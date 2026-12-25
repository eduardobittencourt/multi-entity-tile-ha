import type { HomeAssistant, Language } from "./types.ts";

const localeTable = {
  controls: {
    native: ["Native features", "Recursos nativos"],
    button: ["Button", "Botão"],
    toggle: ["Toggle / Lock", "Interruptor / Trava"],
    "more-info": ["More info", "Mais informações"],
    action: ["Perform action", "Executar ação do HA"],
  },
  fields: {
    entity: ["Primary entity", "Entidade principal"],
    control_entity: ["Entity", "Entidade"],
    name: ["Title", "Título"],
    title_entity: ["Title entity", "Entidade do título"],
    icon_entity: ["Icon entity", "Entidade do ícone"],
    more_info_entity: ["More info entity", "Entidade de Mais informações"],
    states: ["Displayed states", "Estados exibidos"],
    icon: ["Icon", "Ícone"],
    color: ["Color", "Cor"],
    show_entity_picture: ["Show entity picture", "Mostrar imagem da entidade"],
    hide_state: ["Hide state", "Ocultar estado"],
    time_format: ["Time format", "Formato de hora"],
    tap_action: ["On card tap", "Ao tocar no card"],
    hold_action: ["On card hold", "Ao segurar o card"],
    double_tap_action: ["On card double tap", "Ao tocar duas vezes no card"],
    icon_tap_action: ["On icon tap", "Ao tocar no ícone"],
    icon_hold_action: ["On icon hold", "Ao segurar o ícone"],
    icon_double_tap_action: ["On icon double tap", "Ao tocar duas vezes no ícone"],
    label: ["Button label", "Texto no botão"],
    accessible_label: ["Accessible label", "Nome acessível"],
    on_icon: ["Active icon", "Ícone quando ativo"],
    off_icon: ["Inactive icon", "Ícone quando inativo"],
    perform_action: ["Action (domain.action)", "Ação (domínio.ação)"],
    data: ["Action data", "Dados da ação"],
    features_columns: ["Control columns", "Colunas dos controles"],
  },
  ui: {
    state_entity: ["Entity", "Entidade"],
    state_attribute: ["Attribute", "Atributo"],
    state_attribute_helper: [
      "Leave empty for the entity state, or choose an attribute or last_changed.",
      "Deixe vazio para o estado da entidade, ou escolha um atributo ou last_changed.",
    ],
    conditions: ["Home Assistant conditions", "Condições do Home Assistant"],
    color_active: ["Active rule", "Regra ativa"],
    color_heading: ["State colors", "Cores do estado"],
    color_default: ["Default color or #hex", "Cor padrão ou #hex"],
    color_rule: ["Color or #hex", "Cor ou #hex"],
    color_value: ["Value", "Valor"],
    color_min: ["Minimum", "Mínimo"],
    color_max: ["Maximum", "Máximo"],
    color_operator: ["Comparison", "Comparação"],
    color_move: ["Reorder rule", "Reordenar regra"],
    color_add: ["Add rule", "Adicionar regra"],
    color_duplicate: ["Duplicate", "Duplicar"],
    below: ["Below", "Abaixo de"],
    above: ["Above", "Acima de"],
    between: ["Between (inclusive)", "Entre (inclusivo)"],
    gte: ["At least", "No mínimo"],
    lte: ["At most", "No máximo"],
    eq: ["Equals", "Igual a"],
    ne: ["Does not equal", "Diferente de"],
    contains: ["Contains", "Contém"],
    state_label: ["Label", "Rótulo"],
    state_hide_unknown: ["Hide when unknown", "Ocultar quando desconhecido"],
    state_hide_unavailable: ["Hide when unavailable", "Ocultar quando indisponível"],
    states_heading: ["Displayed states", "Estados exibidos"],
    add_state: ["Add state", "Adicionar estado"],
    edit_state: ["Edit state", "Editar estado"],
    duplicate_state: ["Duplicate state", "Duplicar estado"],
    reorder_state: ["Reorder state", "Reordenar estado"],
    advanced_options: ["Advanced options", "Opções avançadas"],
    controls_heading: ["Controls", "Controles"],
    add_control: ["Add control", "Adicionar controle"],
    edit_control: ["Edit control", "Editar controle"],
    duplicate_control: ["Duplicate control", "Duplicar controle"],
    back: ["Back", "Voltar"],
    reorder_control: ["Reorder control", "Reordenar controle"],
    reorder_control_title: [
      "Drag or use the Up and Down arrow keys",
      "Arraste ou use as setas para cima e para baixo",
    ],
    no_features_selected: ["No features selected", "Nenhum recurso selecionado"],
    visibility: ["Visibility", "Visibilidade"],
    visibility_count: [
      (count: number) => `Visibility (${count} ${count === 1 ? "condition" : "conditions"})`,
      (count: number) => `Visibilidade (${count} ${count === 1 ? "condição" : "condições"})`,
    ],
    conditional: ["Conditional", "Condicional"],
    hidden_now: ["Hidden now", "Oculto agora"],
    missing_entity_badge: ["Missing entity", "Entidade inexistente"],
    missing_entities_warning: [
      (entities: string[]) => `${entities.length === 1 ? "Missing entity" : "Missing entities"}: ${entities.join(", ")}`,
      (entities: string[]) => `${entities.length === 1 ? "Entidade inexistente" : "Entidades inexistentes"}: ${entities.join(", ")}`,
    ],
    preview_conditions: ["Preview live conditions", "Pré-visualizar condições reais"],
    preview_conditions_helper: [
      "Apply visibility and state filters in preview without changing YAML.",
      "Aplica visibilidade e filtros de estado na prévia sem alterar o YAML.",
    ],
    remove: ["Remove", "Remover"],
    tile_features: ["Tile features", "Recursos do Tile"],
    features_columns_auto: ["Automatic", "Automático"],
    features_columns_helper: [
      "Automatic uses up to 3 columns below the header in inline mode, or 1 column in bottom and vertical layouts.",
      "Automático usa até 3 colunas abaixo do cabeçalho no modo em linha, ou 1 coluna nos layouts inferior e vertical.",
    ],
    import_tile_heading: ["Import from native Tile", "Importar de Tile nativo"],
    import_tile_helper: [
      "Paste a native Tile card YAML configuration. Importing replaces this card's current settings until you save or cancel.",
      "Cole o YAML de um card Tile nativo. A importação substitui as configurações atuais deste card até você salvar ou cancelar.",
    ],
    import_tile_fallback_helper: [
      "Paste a native Tile card configuration as JSON. Importing replaces this card's current settings until you save or cancel.",
      "Cole a configuração de um card Tile nativo em JSON. A importação substitui as configurações atuais deste card até você salvar ou cancelar.",
    ],
    import_tile_placeholder: [
      '{"type": "tile", "entity": "light.living_room"}',
      '{"type": "tile", "entity": "light.living_room"}',
    ],
    import_tile_action: ["Import", "Importar"],
  },
  errors: {
    tile_load: [
      "Could not load Home Assistant's Tile card.",
      "Não foi possível carregar o Tile do Home Assistant.",
    ],
    visibility_editor_load: [
      "Could not load Home Assistant's visibility editor.",
      "Não foi possível carregar o editor de visibilidade do Home Assistant.",
    ],
    invalid_config: [
      "Provide a valid card configuration.",
      "Informe uma configuração válida para o card.",
    ],
    invalid_entity: [
      (key: string) => `Provide a valid entity in ${key}.`,
      (key: string) => `Informe uma entidade válida em ${key}.`,
    ],
    invalid_list_entity: [
      (key: string) => `Each item in ${key} needs a valid entity.`,
      (key: string) => `Cada item em ${key} precisa de uma entidade válida.`,
    ],
    invalid_features: [
      "Provide a valid list in features.",
      "Informe uma lista válida em features.",
    ],
    invalid_features_columns: [
      "Provide a whole number from 1 to 4 in features_columns.",
      "Informe um número inteiro de 1 a 4 em features_columns.",
    ],
    invalid_control_type: [
      (kind: string) => `Invalid control type: ${kind}.`,
      (kind: string) => `Tipo de controle inválido: ${kind}.`,
    ],
    invalid_state_color: ["Complete the color rules and choose a palette color or hex code.", "Complete as regras de cor e escolha uma cor da paleta ou um código hexadecimal."],
    missing_state_entity: [
      "Choose an entity for the state.",
      "Escolha a entidade do estado.",
    ],
    missing_control_entity: [
      "Choose an entity for the control.",
      "Escolha a entidade do controle.",
    ],
    missing_native_feature: [
      "Add a native feature for the selected entity.",
      "Adicione um recurso nativo para a entidade selecionada.",
    ],
    invalid_button_entity: [
      (entity: string) => `Use a button, scene, or script for ${entity}, or choose another control type.`,
      (entity: string) => `Use um botão, cena ou script em ${entity}, ou escolha outro tipo de controle.`,
    ],
    invalid_action: [
      "Provide the action in domain.action format.",
      "Informe a ação no formato domínio.ação.",
    ],
    invalid_control_data: [
      (entity: string) => `Data for control ${entity} must be an object.`,
      (entity: string) => `Os dados do controle ${entity} precisam ser um objeto.`,
    ],
    invalid_visibility: [
      (entity: string) => `Provide a valid list in visibility for ${entity}.`,
      (entity: string) => `Informe uma lista válida em visibility para ${entity}.`,
    ],
    invalid_state_flag: [
      (key: string, entity: string) => `Provide a boolean value in ${key} for ${entity}.`,
      (key: string, entity: string) => `Informe um valor booleano em ${key} para ${entity}.`,
    ],
    feature_support_unavailable: [
      "Could not verify supported features for the selected entity.",
      "Não foi possível verificar os recursos da entidade selecionada.",
    ],
    unsupported_features: [
      (list: string) => `Remove features incompatible with this entity: ${list}.`,
      (list: string) => `Remova os recursos incompatíveis com esta entidade: ${list}.`,
    ],
    pending_replacement: [
      "Choose a feature for the new entity. The previous control stays on the card.",
      "Escolha um recurso para a nova entidade. O controle anterior continua no card.",
    ],
    invalid_tile_import: [
      "Provide a valid native Tile configuration.",
      "Informe uma configuração válida de Tile nativo.",
    ],
    invalid_tile_import_type: [
      (type: string) => `Only native Tile configurations are supported (found type: ${type}).`,
      (type: string) => `Apenas configurações de Tile nativo são suportadas (tipo encontrado: ${type}).`,
    ],
    invalid_tile_import_field: [
      (field: string) => `Provide a valid value in ${field}.`,
      (field: string) => `Informe um valor válido em ${field}.`,
    ],
    invalid_tile_state_content: [
      "Provide a non-empty string or list of non-empty strings in state_content.",
      "Informe uma string não vazia ou uma lista de strings não vazias em state_content.",
    ],
    invalid_tile_import_syntax: [
      "Provide valid YAML or JSON syntax before importing.",
      "Informe uma sintaxe YAML ou JSON válida antes de importar.",
    ],
  },
};

type LocalizedTable = {
  [S in keyof typeof localeTable]: {
    [K in keyof typeof localeTable[S]]: typeof localeTable[S][K] extends (infer V)[] ? V : never;
  };
};
const buildLocale = (index: number): LocalizedTable => Object.fromEntries(
  Object.entries(localeTable).map(([section, entries]) => [
    section,
    Object.fromEntries(Object.entries(entries).map(([key, values]) => [key, values[index]])),
  ]),
) as LocalizedTable;

const translations = { en: buildLocale(0), "pt-BR": buildLocale(1) };

export function resolveLanguage(hass?: HomeAssistant): Language {
  const raw = hass?.locale?.language ?? hass?.language ??
    (typeof document !== "undefined" ? document.documentElement?.lang : "") ?? "";
  return String(raw).toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

export function getStrings(hassOrLang?: HomeAssistant | string) {
  if (typeof hassOrLang !== "string") return translations[resolveLanguage(hassOrLang)];
  return translations[Object.hasOwn(translations, hassOrLang) ? hassOrLang as Language : resolveLanguage()];
}

export function localizeHa(hass: HomeAssistant | undefined, keys: string | string[], fallback: string | undefined) {
  if (typeof hass?.localize !== "function") return fallback;
  for (const key of [keys].flat()) {
    const value = hass.localize(key);
    if (value && value !== key) return value;
  }
  return fallback;
}

export const layoutLabels = {
  content: { en: "Content", "pt-BR": "Conteúdo" },
  interactions: { en: "Interactions", "pt-BR": "Interações" },
  content_layout: { en: "Content layout", "pt-BR": "Layout do conteúdo" },
  features_position: { en: "Features position", "pt-BR": "Posição das funcionalidades" },
  verticalHint: {
    en: "Always displayed at the bottom when vertical layout is enabled",
    "pt-BR": "Sempre exibida na parte inferior quando o layout vertical está ativado",
  },
} satisfies Record<string, Record<Language, string>>;

const haFieldKeys: Record<string, string | string[]> = {
  control_entity: "ui.panel.lovelace.editor.card.generic.entity",
  state_entity: "ui.panel.lovelace.editor.card.generic.entity",
  state_attribute: "ui.panel.lovelace.editor.card.generic.attribute",
  icon: "ui.panel.lovelace.editor.card.generic.icon",
  color: ["ui.panel.lovelace.editor.card.tile.color", "ui.panel.lovelace.editor.card.generic.color"],
  show_entity_picture: "ui.panel.lovelace.editor.card.tile.show_entity_picture",
  hide_state: "ui.panel.lovelace.editor.card.tile.hide_state",
  time_format: "ui.panel.lovelace.editor.card.generic.time_format",
  content_layout: "ui.panel.lovelace.editor.card.tile.content_layout",
  features_position: "ui.panel.lovelace.editor.card.tile.features_position",
  tap_action: ["ui.panel.lovelace.editor.card.tile.tap_action", "ui.panel.lovelace.editor.card.generic.tap_action"],
  hold_action: ["ui.panel.lovelace.editor.card.tile.hold_action", "ui.panel.lovelace.editor.card.generic.hold_action"],
  double_tap_action: ["ui.panel.lovelace.editor.card.tile.double_tap_action", "ui.panel.lovelace.editor.card.generic.double_tap_action"],
  icon_tap_action: "ui.panel.lovelace.editor.card.tile.icon_tap_action",
  icon_hold_action: "ui.panel.lovelace.editor.card.tile.icon_hold_action",
  icon_double_tap_action: "ui.panel.lovelace.editor.card.tile.icon_double_tap_action",
};

const haHelperKeys = {
  color: "ui.panel.lovelace.editor.card.tile.color_helper",
  tap_action: "ui.panel.lovelace.editor.card.tile.tap_action_description",
  hold_action: "ui.panel.lovelace.editor.card.tile.hold_action_description",
  double_tap_action: "ui.panel.lovelace.editor.card.tile.double_tap_action_description",
  icon_tap_action: "ui.panel.lovelace.editor.card.tile.icon_tap_action_description",
  icon_hold_action: "ui.panel.lovelace.editor.card.tile.icon_hold_action_description",
  icon_double_tap_action: "ui.panel.lovelace.editor.card.tile.icon_double_tap_action_description",
};

function ownValue<T>(table: Record<string, T>, name: string): T | undefined {
  return Object.hasOwn(table, name) ? table[name] : undefined;
}

export function localizedFieldHelper(name: string, hass: HomeAssistant | undefined) {
  const key = ownValue(haHelperKeys, name);
  return key && localizeHa(hass, key, undefined);
}

export function localizedFieldLabel(name: string, hass: HomeAssistant | undefined, lang = resolveLanguage(hass)) {
  const { fields } = getStrings(lang);
  const fallback = ownValue(fields, name) ?? ownValue(layoutLabels, name)?.[lang];
  const keys = ownValue(haFieldKeys, name);
  return keys ? localizeHa(hass, keys, fallback) : fallback;
}

export function localizedVisibilityLabel(count: number, hass: HomeAssistant | undefined, lang = resolveLanguage(hass)) {
  const { ui } = getStrings(lang);
  const base = localizeHa(hass, "ui.panel.lovelace.editor.edit_card.tab_visibility", ui.visibility);
  if (!count) return base;
  const rawLang = String(hass?.locale?.language ?? hass?.language ?? "").toLowerCase();
  if (!rawLang || rawLang.startsWith("en") || rawLang.startsWith("pt")) {
    return ui.visibility_count(count);
  }
  return `${base} (${count})`;
}

export const layoutOptions: Record<"content_layout" | "features_position", Record<string, { label: Record<Language, string>; haLabel?: string; description?: Record<Language, string>; haDescription?: string }>> = {
  content_layout: {
    horizontal: {
      label: { en: "Horizontal", "pt-BR": "Horizontal" },
      haLabel: "ui.panel.lovelace.editor.card.tile.content_layout_options.horizontal",
    },
    vertical: {
      label: { en: "Vertical", "pt-BR": "Vertical" },
      haLabel: "ui.panel.lovelace.editor.card.tile.content_layout_options.vertical",
    },
  },
  features_position: {
    bottom: {
      label: { en: "Bottom", "pt-BR": "Inferior" },
      haLabel: "ui.panel.lovelace.editor.card.tile.features_position_options.bottom",
      description: { en: "Displays all features stacked", "pt-BR": "Exibe todas as funcionalidades empilhadas" },
      haDescription: "ui.panel.lovelace.editor.card.tile.features_position_options.bottom_description",
    },
    inline: {
      label: { en: "Inline", "pt-BR": "Em linha" },
      haLabel: "ui.panel.lovelace.editor.card.tile.features_position_options.inline",
      description: {
        en: "Displays the first feature next to the title and the next ones below",
        "pt-BR": "Exibe a primeira funcionalidade ao lado do título e as próximas abaixo",
      },
    },
  },
};
