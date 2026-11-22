export type GameId = 'mafia' | 'outside-story' | 'who-am-i' | 'guess-the-word';
export type MafiaRole = 'mafia' | 'doctor' | 'detective' | 'citizen';
export type GameWinner = 'town' | 'mafia' | 'group' | 'outsider' | 'team-a' | 'team-b' | 'draw';
export interface GamePlayer { readonly id: string; readonly name: string }
export interface RoleAssignment { readonly playerId: string; readonly role: MafiaRole }
export interface VoteResult { readonly winnerId: string | null; readonly tied: boolean; readonly counts: Readonly<Record<string, number>> }
