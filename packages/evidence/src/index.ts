export { EvidenceService, validateClaimStatus, EMBEDDING_MODEL, EMBEDDING_DIMENSIONS } from "./service";
export type {
  EvidenceSourceCreate,
  EvidenceClaimCreate,
  EvidenceClaimUpdate,
  EvidenceClaimStatus,
  EvidenceClaimSourceLink,
  EvidenceChunk,
  EvidenceSearchQuery,
  EvidenceSearchResult,
} from "./types";
export type { EvidenceSource, EvidenceClaim } from "@researchlab/database";
