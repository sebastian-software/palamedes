// This file is generated from crates/palamedes-node via napi-rs typegen.
// Do not edit by hand. Run `pnpm --filter @palamedes/core-node generate-native-types`.

export interface CatalogOrigin {
  file: string;
  line: number;
  scope?: string;
}
export interface ParsedCatalogOrigin {
  file: string;
  scope?: string;
}
export interface CatalogUpdateMessage {
  message: string;
  context?: string;
  placeholders?: Record<string, Array<string>>;
  extractedComments: Array<string>;
  origins: Array<CatalogOrigin>;
}
export type PoLineBreaks = "Auto" | "Off"
export interface PoOutputOptions {
  lineBreaks?: PoLineBreaks;
}
export interface CatalogUpdateRequest {
  targetPath: string;
  locale: string;
  sourceLocale: string;
  clean: boolean;
  forceClean?: boolean;
  format?: CatalogConfigFormat;
  po?: PoOutputOptions;
  messages: Array<CatalogUpdateMessage>;
}
export interface CatalogUpdateStats {
  total: number;
  added: number;
  changed: number;
  unchanged: number;
  obsoleteMarked: number;
  obsoleteRemoved: number;
}
export interface CatalogUpdateResult {
  created: boolean;
  updated: boolean;
  stats: CatalogUpdateStats;
  diagnostics: Array<CatalogDiagnostic>;
}
export interface CatalogParseRequest {
  targetPath: string;
  locale: string;
  sourceLocale: string;
  format?: CatalogConfigFormat;
}
export interface ParsedCatalogMessage {
  message: string;
  context?: string;
  comments: Array<string>;
  origins: Array<ParsedCatalogOrigin>;
  obsolete: boolean;
  translated: boolean;
  machine?: MachineMetadata;
}
export interface MachineMetadata {
  lock: string;
  ai?: AiProvenance;
}
export interface AiProvenance {
  model: string;
  confidence?: number;
}
export interface CatalogParseResult {
  locale?: string;
  headers: Record<string, string>;
  messages: Array<ParsedCatalogMessage>;
  diagnostics: Array<CatalogDiagnostic>;
}
export interface TranslationCandidateId {
  catalog: string;
  locale: string;
  message: string;
  context?: string;
}
export interface TranslationCandidateRequest {
  config: CatalogArtifactConfig;
  locales?: Array<string>;
  targets?: Array<TranslationCandidateId>;
  maxOrigins?: number;
}
export type TranslationValueKind = "Singular" | "Plural"
export type TranslationPluralKind = "Cardinal" | "Ordinal"
export interface TranslationValue {
  kind: TranslationValueKind;
  value?: string;
  variable?: string;
  pluralKind?: TranslationPluralKind;
  offset?: number;
  values?: Record<string, string>;
}
export interface TranslationWorkflowOrigin {
  file: string;
  scope?: string;
}
export interface TranslationReviewState {
  translated: boolean;
  fuzzy: boolean;
  obsolete: boolean;
}
export interface TranslationCandidate {
  id: TranslationCandidateId;
  targetPath: string;
  format: CatalogConfigFormat;
  source: TranslationValue;
  translation: TranslationValue;
  comments: Array<string>;
  origins: Array<TranslationWorkflowOrigin>;
  review: TranslationReviewState;
  machine?: MachineMetadata;
  fingerprint: string;
}
export interface TranslationWorkflowDiagnostic {
  code: string;
  message: string;
  id?: TranslationCandidateId;
  catalogPath?: string;
  locale?: string;
}
export interface TranslationCandidateResult {
  candidates: Array<TranslationCandidate>;
  diagnostics: Array<TranslationWorkflowDiagnostic>;
}
export interface TranslationMachineProvenance {
  ai?: AiProvenance;
}
export interface TranslationPatch {
  id: TranslationCandidateId;
  fingerprint: string;
  translation: TranslationValue;
  machine?: TranslationMachineProvenance;
}
export interface TranslationPatchRequest {
  config: CatalogArtifactConfig;
  patches: Array<TranslationPatch>;
  po?: PoOutputOptions;
}
export type TranslationPatchOutcomeStatus = "Applied" | "Unchanged" | "Rejected" | "NotApplied"
export interface TranslationPatchOutcome {
  id: TranslationCandidateId;
  status: TranslationPatchOutcomeStatus;
}
export interface TranslationPatchStats {
  requested: number;
  applied: number;
  unchanged: number;
  catalogsUpdated: number;
}
export interface TranslationPatchResult {
  updated: boolean;
  stats: TranslationPatchStats;
  outcomes: Array<TranslationPatchOutcome>;
  diagnostics: Array<TranslationWorkflowDiagnostic>;
}
export interface CatalogMachineTranslationInspectionRequest {
  config: CatalogArtifactConfig;
  locales?: Array<string>;
}
export type CatalogMachineTranslationStatus = "Current" | "Stale" | "Absent" | "Invalid"
export interface CatalogMachineTranslationMessage {
  message: string;
  context?: string;
  status: CatalogMachineTranslationStatus;
}
export interface CatalogMachineTranslationInspection {
  catalog: string;
  targetPath: string;
  locale: string;
  current: number;
  stale: number;
  absent: number;
  invalid: number;
  details: Array<CatalogMachineTranslationMessage>;
}
export interface CatalogMachineTranslationInspectionResult {
  catalogs: Array<CatalogMachineTranslationInspection>;
}
export interface CatalogCombineInput {
  content: string;
  label?: string;
}
export type CatalogConflictStrategy = "UseFirst" | "UseLast" | "Error"
export type CatalogCombineSelectionName = "All" | "Unique"
export interface CatalogCombineSelectionThreshold {
  moreThan?: number;
  lessThan?: number;
}
export interface CatalogCombineRequest {
  inputs: Array<CatalogCombineInput>;
  sourceLocale: string;
  locale?: string;
  conflictStrategy?: CatalogConflictStrategy;
  selection?: CatalogCombineSelectionName | CatalogCombineSelectionThreshold;
  includeObsolete?: boolean;
}
export interface CatalogCombineStats {
  inputs: number;
  definitions: number;
  selected: number;
  skipped: number;
  conflictsResolved: number;
  total: number;
}
export interface CatalogCombineResult {
  content: string;
  stats: CatalogCombineStats;
  diagnostics: Array<CatalogDiagnostic>;
}
export interface CatalogThreeWayMergeRequest {
  ancestor: CatalogCombineInput;
  ours: CatalogCombineInput;
  theirs: CatalogCombineInput;
  format: CatalogFileFormat;
  sourceLocale: string;
  locale?: string;
  conflictStrategy?: CatalogConflictStrategy;
  po?: PoOutputOptions;
}
export type CatalogFileFormat = "Po" | "Fcl"
export interface CatalogFileCombineRequest {
  inputPaths: Array<string>;
  outputPath: string;
  format?: CatalogFileFormat;
  sourceLocale: string;
  locale?: string;
  conflictStrategy?: CatalogConflictStrategy;
  po?: PoOutputOptions;
}
export interface CatalogFileCombineResult {
  outputPath: string;
  format: CatalogFileFormat;
  stats: CatalogCombineStats;
  diagnostics: Array<CatalogDiagnostic>;
}
export interface CatalogFileThreeWayMergeRequest {
  ancestorPath: string;
  oursPath: string;
  theirsPath: string;
  outputPath: string;
  format?: CatalogFileFormat;
  sourceLocale: string;
  locale?: string;
  conflictStrategy?: CatalogConflictStrategy;
  po?: PoOutputOptions;
}
export type CatalogDiagnosticSeverity = "Info" | "Warning" | "Error"
export interface CatalogDiagnosticSourceKey {
  message: string;
  context?: string;
}
export interface CatalogDiagnostic {
  severity: CatalogDiagnosticSeverity;
  code: string;
  message: string;
  sourceKey?: CatalogDiagnosticSourceKey;
}
export interface TargetTextCheckOptions {
  boundaryWhitespace?: boolean;
  metadataLeakage?: boolean;
}
export interface TargetTextSpan {
  start: number;
  end: number;
}
export interface TranslationTargetText {
  id: TranslationCandidateId;
  translation: TranslationValue;
}
export interface TranslationTargetTextRequest {
  targets: Array<TranslationTargetText>;
  checks?: TargetTextCheckOptions;
}
export interface TranslationTargetTextDiagnostic {
  severity: CatalogDiagnosticSeverity;
  code: string;
  message: string;
  span: TargetTextSpan;
}
export interface TranslationTargetTextResult {
  id: TranslationCandidateId;
  target: string;
  diagnostics: Array<TranslationTargetTextDiagnostic>;
}
export interface CatalogAuditCheckOptions {
  completeness?: boolean;
  extraMessages?: boolean;
  icuSyntax?: boolean;
  icuCompatibility?: boolean;
  semanticMetadata?: boolean;
  obsoleteEntries?: boolean;
  fuzzyFlags?: boolean;
  targetText?: TargetTextCheckOptions;
}
export interface CatalogAuditRequest {
  config: CatalogArtifactConfig;
  locales?: Array<string>;
  checks?: CatalogAuditCheckOptions;
  metadata?: Array<MessageMetadataInput>;
}
export interface CatalogAuditSummary {
  sourceMessages: number;
  targetLocales: number;
  diagnostics: number;
  errors: number;
  warnings: number;
  infos: number;
}
export interface CatalogAuditDiagnostic {
  span?: TargetTextSpan;
  severity: CatalogDiagnosticSeverity;
  code: string;
  message: string;
  catalogPath: string;
  locale?: string;
  sourceKey?: CatalogDiagnosticSourceKey;
  name?: string;
}
export interface CatalogAuditResult {
  summary: CatalogAuditSummary;
  diagnostics: Array<CatalogAuditDiagnostic>;
}
export interface MessageMetadataInput {
  msgid: string;
  msgctxt?: string;
  description?: string;
  origin: Array<MessageOriginMetadata>;
  args?: Record<string, MessageArgumentKind | MessageArgumentMetadata>;
  tags?: Array<string>;
  selectors?: Record<string, MessageSelectorMetadata>;
}
export interface MessageMetadata {
  msgid: string;
  msgctxt?: string;
  description?: string;
  origin: Array<MessageOriginMetadata>;
  args: Record<string, MessageArgumentMetadata>;
  tags: Array<string>;
  selectors: Record<string, MessageSelectorMetadata>;
}
export interface MessageMetadataDiagnostic {
  severity: CatalogDiagnosticSeverity;
  code: string;
  message: string;
  name?: string;
}
export interface MessageMetadataValidationReport {
  diagnostics: Array<MessageMetadataDiagnostic>;
}
export interface MessageOriginMetadata {
  file?: string;
  line?: number;
  component?: string;
  route?: string;
}
export type MessageArgumentKind = "String" | "Number" | "Date" | "Time" | "Datetime" | "Boolean" | "Enum" | "List" | "Duration" | "RelativeTime" | "Name" | "Unknown"
export interface MessageArgumentMetadata {
  kind: MessageArgumentKind;
  role?: string;
  values: Array<string>;
  format?: MessageArgumentFormatMetadata;
}
export interface MessageArgumentFormatMetadata {
  style?: string;
  styleKind?: MessageFormatStyleKind;
}
export type MessageFormatStyleKind = "None" | "Predefined" | "Skeleton" | "Pattern"
export interface MessageSelectorMetadata {
  kind: MessageSelectorKind;
  cases: Array<string>;
  offset?: number;
}
export type MessageSelectorKind = "Select" | "Plural" | "Selectordinal"
export interface CatalogArtifactSourceKey {
  message: string;
  context?: string;
}
export type CatalogArtifactDiagnosticSeverity = "Info" | "Warning" | "Error"
export interface CatalogArtifactMissingMessage {
  compiledId: string;
  sourceKey: CatalogArtifactSourceKey;
  requestedLocale: string;
  resolvedLocale?: string;
}
export interface CatalogArtifactDiagnostic {
  severity: CatalogArtifactDiagnosticSeverity;
  code: string;
  message: string;
  compiledId: string;
  sourceKey: CatalogArtifactSourceKey;
  locale: string;
}
export interface CatalogArtifactResult {
  messages: Record<string, string>;
  watchFiles: Array<string>;
  missing: Array<CatalogArtifactMissingMessage>;
  diagnostics: Array<CatalogArtifactDiagnostic>;
  resolvedLocaleChain?: Array<string>;
}
export interface CatalogModuleRequest {
  config: CatalogArtifactConfig;
  resourcePath: string;
  locale: string;
  pseudoLocale?: string;
  failOnMissing?: boolean;
  missingFailureHint?: string;
  compileFailureHint?: string;
  diagnosticsWarningHint?: string;
}
export interface CatalogModuleResult {
  code: string;
  warnings: Array<string>;
  watchFiles: Array<string>;
  locale: string;
}
export interface CatalogArtifactCatalogConfig {
  path: string;
  format?: CatalogConfigFormat;
  sourceLocale?: string;
  /**
   * Host-side source selection only. Native catalog workflows do not apply
   * these patterns; adapters such as the Vite plugin filter source modules
   * before invoking the native operation.
   */
  include?: Array<string>;
  /**
   * Host-side source selection only. Native catalog workflows do not apply
   * these patterns; adapters such as the Vite plugin filter source modules
   * before invoking the native operation.
   */
  exclude?: Array<string>;
}
export type CatalogConfigFormat = "Po" | "Fcl"
export interface CatalogArtifactConfig {
  rootDir: string;
  locales: Array<string>;
  sourceLocale: string;
  fallbackLocales?: Array<string> | Record<string, Array<string>>;
  pseudoLocale?: string;
  catalogs: Array<CatalogArtifactCatalogConfig>;
}
export interface CatalogArtifactRequest {
  config: CatalogArtifactConfig;
  resourcePath: string;
}
export interface CatalogArtifactSelectedRequest {
  config: CatalogArtifactConfig;
  resourcePath: string;
  compiledIds: Array<string>;
}
export interface ExtractedMessageOrigin {
  filename: string;
  line: number;
  column?: number;
  scope?: string;
}
export interface NativeExtractedMessage {
  message: string;
  comment?: string;
  context?: string;
  placeholders?: Record<string, string>;
  origin: ExtractedMessageOrigin;
}
export interface ExtractCatalogMessagesRequest {
  rootDir: string;
  files: Array<string>;
  /**
   * Worker threads for the parallel extraction pass. Omit to use the
   * measured default; 1 forces serial extraction.
   */
  maxThreads?: number;
  referenceScopes?: boolean;
  mdx?: NativeMdxOptions;
}
export interface ExtractCatalogFileFailure {
  path: string;
  message: string;
}
export interface ExtractCatalogMessagesResult {
  messages: Array<CatalogUpdateMessage>;
  fileCount: number;
  failedFiles: Array<ExtractCatalogFileFailure>;
}
export type NativeMdxFramework = "React" | "Solid"
export interface NativeMdxOptions {
  framework?: NativeMdxFramework;
  translatableAttributes?: Array<string>;
  frontMatterFields?: Array<string>;
  transModule?: string;
  runtimeModule?: string;
  ignoreDirective?: string;
  /**
   * Include authored source messages as diagnostic source metadata.
   * Defaults to `false`; the metadata never supplies runtime output.
   */
  includeSourceMetadata?: boolean;
  /**
   * Extract MDX page slugs under the `"URL Slug"` gettext context, deriving
   * a filename-based default slug when frontmatter omits `slug`.
   * Defaults to `false`.
   */
  extractSlugs?: boolean;
}
export interface NativeMdxDiagnostic {
  code: string;
  message: string;
  primary: NativeSourceRange;
  related?: NativeSourceRange;
}
export interface NativeMdxAnalysisResult {
  messages: Array<NativeExtractedMessage>;
  diagnostics: Array<NativeMdxDiagnostic>;
  code?: string;
  compiledIds: Array<string>;
  map?: NativeTransformSourceMap;
}
export interface NativeInfo {
  palamedesVersion: string;
  ferrocatVersion: string;
}
export interface ParsedPoItem {
  msgid: string;
  msgctxt?: string;
  references: Array<string>;
  msgidPlural?: string;
  msgstr: Array<string>;
  comments: Array<string>;
  extractedComments: Array<string>;
  flags: Record<string, boolean>;
  metadata: Record<string, string>;
  obsolete: boolean;
  nplurals: number;
}
export interface ParsedPoFile {
  comments: Array<string>;
  extractedComments: Array<string>;
  headers: Record<string, string>;
  headerOrder: Array<string>;
  items: Array<ParsedPoItem>;
}
export interface TranslationReferenceEntry {
  id: TranslationCandidateId;
  translation: TranslationValue;
  origins?: Array<TranslationWorkflowOrigin>;
}
export interface TranslationReferenceRequest {
  references: Array<TranslationReferenceEntry>;
  targets: Array<TranslationCandidateId>;
  maxReferences?: number;
  maxOrigins?: number;
}
export interface TranslationReferenceMatch {
  id: TranslationCandidateId;
  translation: TranslationValue;
  origins: Array<TranslationWorkflowOrigin>;
  matchKind: string;
  reason: string;
}
export interface TranslationReferenceMatches {
  id: TranslationCandidateId;
  references: Array<TranslationReferenceMatch>;
}
export interface TranslationReferenceResult {
  matches: Array<TranslationReferenceMatches>;
  diagnostics: Array<TranslationWorkflowDiagnostic>;
}
export interface RouteManifestRequest {
  config: CatalogArtifactConfig;
  locales?: Array<string>;
  defaultLocale?: string;
}
export interface RouteManifestDiagnostic {
  severity: CatalogDiagnosticSeverity;
  code: string;
  message: string;
  catalogPath?: string;
  locale?: string;
  sourceKey?: CatalogDiagnosticSourceKey;
  slug?: string;
}
export interface RouteManifestResult {
  locales: Array<string>;
  defaultLocale: string;
  segmentsByLocale: Record<string, Record<string, string>>;
  diagnostics: Array<RouteManifestDiagnostic>;
  watchFiles: Array<string>;
  code?: string;
}
export interface NativeSourceRuleOptions {
  placeholderOnly?: string;
  emptyComponentOnly?: string;
  preferTransInJsx?: string;
  pseudoPlural?: string;
}
export interface NativeSourceAnalysisOptions {
  sourceLocale?: string;
  mdx?: NativeMdxOptions;
  rules?: NativeSourceRuleOptions;
}
export interface NativeSourceRange {
  start: number;
  end: number;
  line: number;
  column: number;
}
export type NativeSourceDiagnosticSeverity = "Info" | "Warning" | "Error"
export interface NativeSourceDiagnostic {
  code: string;
  severity: NativeSourceDiagnosticSeverity;
  file: string;
  primary: NativeSourceRange;
  message: string;
  help: string;
  related?: NativeSourceRange;
}
export interface NativeSourceAnalysisResult {
  messages: Array<NativeExtractedMessage>;
  diagnostics: Array<NativeSourceDiagnostic>;
}
export type TerminologyKind = "protected" | "advisory"
export interface TerminologyEntry {
  id: string;
  source: string;
  kind: TerminologyKind;
  preferredTarget?: string;
  note?: string;
}
export interface TerminologyRequest {
  message: string;
  entries: Array<TerminologyEntry>;
}
export interface TerminologyMatch {
  entryId: string;
  kind: TerminologyKind;
  literalPath: Array<number>;
  literal: string;
  start: number;
  end: number;
  preferred: boolean;
}
export interface NativeServerFunctionTransformOptions {
  initializerModule: string;
  initializerExport: string;
}
export interface NativeTransformOptions {
  runtimeModule?: string;
  runtimeImportName?: string;
  stripNonEssentialProps?: boolean;
  /**
   * Include authored source messages as diagnostic source metadata.
   * Defaults to `false`; the metadata never supplies runtime output.
   */
  includeSourceMetadata?: boolean;
  serverFunctions?: NativeServerFunctionTransformOptions;
  /** Generate a source map when the module changes. Defaults to `true`. */
  sourceMap?: boolean;
}
export interface NativeTransformEdit {
  start: number;
  end: number;
  text: string;
}
export interface NativeTransformSourceMap {
  version: number;
  sources: Array<string>;
  sourcesContent?: Array<string | undefined | null>;
  names: Array<string>;
  mappings: string;
  file?: string;
}
export interface NativeTransformResult {
  code: string;
  hasChanged: boolean;
  compiledIds: Array<string>;
  edits: Array<NativeTransformEdit>;
  map?: NativeTransformSourceMap;
  prependText?: string;
}

export interface NativeBindings {
  checkTranslationTargets(request: TranslationTargetTextRequest): Array<TranslationTargetTextResult>;
  updateCatalogFile(request: CatalogUpdateRequest): CatalogUpdateResult;
  updateCatalogFileAsync(request: CatalogUpdateRequest, signal?: AbortSignal | undefined | null): Promise<CatalogUpdateResult>;
  parseCatalog(request: CatalogParseRequest): CatalogParseResult;
  listTranslationCandidates(request: TranslationCandidateRequest): TranslationCandidateResult;
  applyTranslationPatches(request: TranslationPatchRequest): TranslationPatchResult;
  applyTranslationPatchesAsync(request: TranslationPatchRequest, signal?: AbortSignal | undefined | null): Promise<TranslationPatchResult>;
  auditCatalogs(request: CatalogAuditRequest): CatalogAuditResult;
  inspectCatalogMachineTranslations(request: CatalogMachineTranslationInspectionRequest): CatalogMachineTranslationInspectionResult;
  inspectCatalogMachineTranslationsAsync(request: CatalogMachineTranslationInspectionRequest, signal?: AbortSignal | undefined | null): Promise<CatalogMachineTranslationInspectionResult>;
  deriveMessageMetadata(message: string, context?: string | undefined | null): MessageMetadata;
  normalizeMessageMetadata(input: MessageMetadataInput): MessageMetadata;
  validateMessageMetadata(input: MessageMetadataInput): MessageMetadataValidationReport;
  combineCatalogs(request: CatalogCombineRequest): CatalogCombineResult;
  combineCatalogFiles(request: CatalogFileCombineRequest): CatalogFileCombineResult;
  mergeCatalogsThreeWay(request: CatalogThreeWayMergeRequest): CatalogCombineResult;
  mergeCatalogFilesThreeWay(request: CatalogFileThreeWayMergeRequest): CatalogFileCombineResult;
  compileCatalogArtifact(request: CatalogArtifactRequest): CatalogArtifactResult;
  compileCatalogArtifactAsync(request: CatalogArtifactRequest, signal?: AbortSignal | undefined | null): Promise<CatalogArtifactResult>;
  compileCatalogModule(request: CatalogModuleRequest): CatalogModuleResult;
  compileCatalogModuleAsync(request: CatalogModuleRequest, signal?: AbortSignal | undefined | null): Promise<CatalogModuleResult>;
  compileCatalogArtifactSelected(request: CatalogArtifactSelectedRequest): CatalogArtifactResult;
  compileCatalogArtifactSelectedAsync(request: CatalogArtifactSelectedRequest, signal?: AbortSignal | undefined | null): Promise<CatalogArtifactResult>;
  renderCatalogModule(messages: Record<string, string>): string;
  extractMessages(source: string, filename: string, mdx?: NativeMdxOptions | undefined | null): Array<NativeExtractedMessage>;
  extractCatalogMessagesFromFiles(request: ExtractCatalogMessagesRequest): ExtractCatalogMessagesResult;
  extractCatalogMessagesFromFilesAsync(request: ExtractCatalogMessagesRequest, signal?: AbortSignal | undefined | null): Promise<ExtractCatalogMessagesResult>;
  analyzeMdx(source: string, filename: string, options?: NativeMdxOptions | undefined | null): NativeMdxAnalysisResult;
  getNativeInfo(): NativeInfo;
  parsePo(source: string): ParsedPoFile;
  findTranslationReferences(request: TranslationReferenceRequest): TranslationReferenceResult;
  compileRouteManifest(request: RouteManifestRequest): RouteManifestResult;
  analyzeSource(source: string, filename: string, options?: NativeSourceAnalysisOptions | undefined | null): NativeSourceAnalysisResult;
  matchTerminology(request: TerminologyRequest): Array<TerminologyMatch>;
  transformMacros(source: string, filename: string, options?: NativeTransformOptions | undefined | null): NativeTransformResult;
}
