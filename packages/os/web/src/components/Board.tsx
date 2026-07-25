import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useProjects } from "../state/projects";
import { flattenSpecs, matchesQuery, isArchived, isDormant, type SpecWithProject } from "../lib/kanbanObserved";
import { flattenFeatures, featureMatchesQuery, type FeatureWithProject } from "../lib/kanbanFeatures";
import { TopBar, type ViewMode } from "./TopBar";
import { ProjectFilter } from "./ProjectFilter";
import { KanbanBoard } from "./KanbanBoard";
import { SpecTable } from "./SpecTable";
import { DetailDrawer } from "./DetailDrawer";
import { OverviewPage, type OverviewDrill } from "./OverviewPage";
import { computeOverview, WINDOWS, type WindowKey } from "../lib/overview";
import type { FeatureActionMsg } from "./FeatureCard";

/**
 * A seleção guarda (projectId, specId) e re-localiza o item a cada render — se
 * a spec sumir num novo snapshot, o drawer fecha sozinho.
 */
export interface SelectedSpec {
  projectId: string;
  specId: string;
}

export function Board({
  onHide,
  onFeatureAction,
  selected: selectedProp,
  onSelect: onSelectProp,
  onClose: onCloseProp,
  onOpenFolderManager,
}: {
  onHide: (id: string, hidden: boolean) => void;
  onFeatureAction?: (msg: FeatureActionMsg) => void;
  selected?: SelectedSpec | null;
  onSelect?: (spec: SelectedSpec) => void;
  onClose?: () => void;
  onOpenFolderManager?: () => void;
}) {
  const { projects, connected, archiveAfterDays } = useProjects();
  const { t } = useTranslation("overview");
  const [view, setView] = useState<ViewMode>("overview");
  const [timeWindow, setTimeWindow] = useState<WindowKey>("7d");
  const [filter, setFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [internalSelected, setInternalSelected] = useState<SelectedSpec | null>(null);

  const isControlled = selectedProp !== undefined;
  const activeSelected = isControlled ? selectedProp : internalSelected;

  const all = flattenSpecs(projects, showHidden);
  const visible = all
    .filter((sp) => filter === null || sp.projectId === filter)
    .filter((sp) => matchesQuery(sp, query));

  // Separação arquivo/dormência × ativo em render-time: depende do relógio, não do disco.
  // 'shown' é o que o componente de listagem recebe; 'selectedItem' ainda usa
  // 'all' pra o drawer poder abrir qualquer spec (inclusive arquivadas).
  // Sem timer de propósito: o próximo render (snapshot do WS ou interação) já
  // reavalia a idade; como o limiar é em dias, não vale um setInterval só pra
  // mover um card no instante exato em que ele cruza o limite.
  const now = Date.now();
  const shown = visible.filter((sp) =>
    view === "archived"
      ? isArchived(sp.spec, now, archiveAfterDays) || isDormant(sp.spec, now)
      : !isArchived(sp.spec, now, archiveAfterDays) && !isDormant(sp.spec, now),
  );

  const selectedItem: SpecWithProject | null =
    activeSelected
      ? all.find((sp) => sp.projectId === activeSelected.projectId && sp.spec.id === activeSelected.specId) ?? null
      : null;

  // Pipeline exclusivo da view kanban: agrupa por FEATURE (não por sessão). Uma
  // feature some quando nenhuma sessão-membro sobrevive aos filtros de
  // archive/dormência — mesmo critério de "shown", aplicado por dentro do map.
  const featureItems: FeatureWithProject[] = flattenFeatures(projects, showHidden)
    .filter((fi) => filter === null || fi.projectId === filter)
    .filter((fi) => featureMatchesQuery(fi, query))
    .map((fi) => ({
      ...fi,
      sessions: fi.sessions.filter((sp) =>
        !isArchived(sp.spec, now, archiveAfterDays) && !isDormant(sp.spec, now)),
    }))
    .filter((fi) => fi.sessions.length > 0);

  // Alvos do "mover para" por projeto: {id, name} únicos, excluindo órfãs (uma
  // feature órfã é uma sessão solta, não um destino válido de mover-para).
  const knownFeaturesByProject = new Map<string, { id: string; name: string }[]>();
  for (const fi of flattenFeatures(projects, showHidden)) {
    if (fi.feature.orphan) continue;
    const list = knownFeaturesByProject.get(fi.projectId) ?? [];
    if (!list.some((kf) => kf.id === fi.feature.id)) {
      list.push({ id: fi.feature.id, name: fi.feature.name });
    }
    knownFeaturesByProject.set(fi.projectId, list);
  }

  // Join sessão → nome da feature pra coluna "Feature" da tabela (chave estável
  // projectId/specId). Features órfãs ficam de fora: o nome delas é o título da
  // própria sessão, e a célula mostra "—" pra sessão sem feature declarada.
  const featureNameBySession = new Map<string, string>();
  for (const fi of flattenFeatures(projects, showHidden)) {
    if (fi.feature.orphan) continue;
    for (const sp of fi.sessions) {
      featureNameBySession.set(`${sp.projectId}/${sp.spec.id}`, fi.feature.name);
    }
  }

  const handleHide = (id: string, hidden: boolean) => {
    if (hidden && filter === id) setFilter(null);
    onHide(id, hidden);
  };

  // Ao desligar "mostrar ocultos", um filtro apontando pra um projeto oculto
  // deixaria o board vazio (o projeto some de flattenSpecs e dos chips). Reseta o
  // filtro nesse caso pra não exibir uma tela em branco sem explicação.
  const handleShowHidden = (v: boolean) => {
    if (!v) setFilter(null);
    setShowHidden(v);
  };

  const handleSelect = (item: SpecWithProject) => {
    const spec: SelectedSpec = { projectId: item.projectId, specId: item.spec.id };
    if (isControlled && onSelectProp) {
      onSelectProp(spec);
    } else {
      setInternalSelected(spec);
    }
  };

  const handleClose = () => {
    if (isControlled && onCloseProp) {
      onCloseProp();
    } else {
      setInternalSelected(null);
    }
  };

  // Drill-down da Overview: cada card/linha desce pro recorte do kanban/tabela
  // que o compõe, reusando os mesmos setters/handlers do resto do Board.
  const drill: OverviewDrill = {
    attentionSession: (item) => {
      setView("kanban");
      const found = all.find((sp) => sp.projectId === item.projectId && sp.spec.id === item.sessionId);
      if (found) handleSelect(found);
    },
    feature: (row) => {
      setView("kanban");
      setFilter(row.projectId);
      setQuery(row.name);
    },
    toTable: () => setView("table"),
  };

  return (
    <div className="app-shell">
      <TopBar connected={connected} query={query} onQuery={setQuery} view={view} onView={setView} onOpenFolderManager={onOpenFolderManager} />
      <ProjectFilter
        projects={projects}
        filter={filter}
        onFilter={setFilter}
        showHidden={showHidden}
        onShowHidden={handleShowHidden}
        onHide={handleHide}
      />
      <main className="board-body">
        {view === "overview" ? (
          <OverviewPage
            data={computeOverview(projects, WINDOWS[timeWindow], Date.now())}
            window={timeWindow}
            onWindow={setTimeWindow}
            onDrill={drill}
          />
        ) : view === "kanban" ? (
          <KanbanBoard
            items={featureItems}
            onSelectSession={handleSelect}
            onFeatureAction={onFeatureAction}
            knownFeaturesByProject={knownFeaturesByProject}
          />
        ) : view === "archived" && shown.length === 0 ? (
          <p className="empty-archived">{t("empty.archived")}</p>
        ) : (
          <SpecTable items={shown} onSelect={handleSelect} featureNameBySession={featureNameBySession} />
        )}
      </main>
      <DetailDrawer item={selectedItem} onClose={handleClose} />
    </div>
  );
}
