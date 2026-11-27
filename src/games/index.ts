export { assignMafiaRoles, defaultMafiaRoleCounts, determineMafiaWinner, getLivingRoleIds, getLivingSilencerId, getNightKillerId, isMafiaRole, resolveMafiaActionTarget, resolveNight, resolveSilencerTarget, resolveTownVote, tallyVotes, validateMafiaRoleCounts } from '@/games/mafia/rules';
export type { MafiaAssignment, MafiaRole, MafiaRoleCounts } from '@/games/mafia/rules';
export { selectOutsider, resolveOutsiderVote } from '@/games/outside/rules';
export { normalizeAnswer, isDuplicateAnswer, startsWithChallengeLetter } from '@/games/word/rules';
export { selectIdentityPlayer, evaluateIdentityGuess } from '@/games/who/rules';
export { scoreCharade } from '@/games/charades/rules';
export { scoreDrawing } from '@/games/draw/rules';
export { tallyMostLikelyVotes } from '@/games/most-likely/rules';
export { normalizeChainWord, validateNextWord } from '@/games/word-chain/rules';
