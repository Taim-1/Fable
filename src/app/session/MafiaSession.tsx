import { useMemo, useRef, useState } from 'react';
import type { GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import {
  assignMafiaRoles,
  determineMafiaWinner,
  getLivingSilencerId,
  getNightKillerId,
  isMafiaRole,
  resolveMafiaActionTarget,
  resolveNight,
  resolveTownVote,
  type MafiaAssignment,
  type MafiaRole,
} from '@/games/mafia/rules';
import { messages } from '@/i18n/messages';
import { GameArt } from '@/app/components/GameArt';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

type Phase =
  | 'intro' | 'role-handoff' | 'role-card' | 'night-intro'
  | 'mafia-handoff' | 'mafia-action'
  | 'silencer-handoff' | 'silencer-action'
  | 'doctor-handoff' | 'doctor-action'
  | 'detective-handoff' | 'detective-action' | 'detective-result'
  | 'day-report' | 'day-discussion' | 'vote-handoff' | 'vote' | 'vote-result' | 'result';

interface Props {
  readonly game: GameDefinition;
  readonly players: readonly Player[];
  readonly language: Language;
  readonly onExit: () => void;
  readonly onAward: (playerName: string, points: number, gameId: GameDefinition['id']) => void;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onRestartNight: () => void;
}

const roleText: Record<Language, Record<MafiaRole, string>> = {
  ar: {
    'mafia-boss': 'شيخ المافيا',
    'silencer-mafia': 'مافيا التسكيت',
    mafia: 'مافيا',
    citizen: 'مواطن',
    doctor: 'مسعف',
    detective: 'محقق',
  },
  en: {
    'mafia-boss': 'Mafia Boss',
    'silencer-mafia': 'Silencer Mafia',
    mafia: 'Mafia',
    citizen: 'Citizen',
    doctor: 'Doctor',
    detective: 'Detective',
  },
  fr: {
    'mafia-boss': 'Chef de la Mafia',
    'silencer-mafia': 'Mafieux silencieux',
    mafia: 'Mafieux',
    citizen: 'Citoyen',
    doctor: 'Médecin',
    detective: 'Détective',
  },
  es: {
    'mafia-boss': 'Jefe de la Mafia',
    'silencer-mafia': 'Mafia Silenciadora',
    mafia: 'Mafia',
    citizen: 'Ciudadano',
    doctor: 'Médico',
    detective: 'Detective',
  },
};

const roleInstructions: Record<Language, Record<MafiaRole, string>> = {
  ar: {
    'mafia-boss': 'أنت صاحب قرار القتل الوحيد ما دمت حياً. اختر لاعباً من خارج المافيا كل ليلة.',
    'silencer-mafia': 'اختر لاعباً من خارج المافيا ليمتنع عن الكلام خلال النهار التالي. يبقى مسموحاً له التصويت.',
    mafia: 'لا تختار القتل ما دام شيخ المافيا حياً. إذا خرج الشيخ من اللعبة، تنتقل إليك صلاحية اختيار ضحية الليل.',
    citizen: 'راقبوا الأحداث واستخدموا النقاش والتصويت لكشف أفراد المافيا.',
    doctor: 'اختر لاعباً حياً لحمايته من القتل الليلي، ويمكنك حماية نفسك.',
    detective: 'افحص لاعباً حياً آخر لتعرف دوره سراً.',
  },
  en: {
    'mafia-boss': 'You are the only killer while alive. Choose one non-Mafia player to eliminate each night.',
    'silencer-mafia': 'Choose one non-Mafia player who cannot speak during the next day. They may still vote.',
    mafia: 'Do not choose a kill while the Mafia Boss is alive. If the Boss is eliminated, you take over the night kill.',
    citizen: 'Watch what happens and use discussion and voting to uncover the Mafia.',
    doctor: 'Choose one living player to protect from the night kill. You may protect yourself.',
    detective: 'Secretly inspect another living player to learn their role.',
  },
  fr: {
    'mafia-boss': 'Tu es le seul à choisir la victime tant que tu es en vie. Choisis chaque nuit une personne hors de la Mafia.',
    'silencer-mafia': 'Choisis une personne hors de la Mafia qui ne pourra pas parler le jour suivant. Elle pourra toujours voter.',
    mafia: 'Ne choisis aucune victime tant que le Chef de la Mafia est vivant. S’il est éliminé, tu prends le relais pour le meurtre nocturne.',
    citizen: 'Observez les événements et utilisez la discussion et le vote pour démasquer la Mafia.',
    doctor: 'Choisis une personne vivante à protéger du meurtre nocturne. Tu peux te protéger toi-même.',
    detective: 'Examine secrètement une autre personne vivante pour découvrir son rôle.',
  },
  es: {
    'mafia-boss': 'Eres quien elige a la víctima mientras sigas vivo. Cada noche elige a una persona que no sea de la Mafia.',
    'silencer-mafia': 'Elige a una persona ajena a la Mafia que no podrá hablar durante el día siguiente. Sí podrá votar.',
    mafia: 'No elijas a quién eliminar mientras el Jefe de la Mafia siga vivo. Si queda eliminado, heredas el asesinato nocturno.',
    citizen: 'Observad lo ocurrido y usad el debate y la votación para descubrir a la Mafia.',
    doctor: 'Elige a una persona viva para protegerla del asesinato nocturno. Puedes protegerte a ti mismo.',
    detective: 'Investiga en secreto a otra persona viva para conocer su rol.',
  },
};

const nightInstructions: Record<Language, string> = {
  ar: 'ليلاً يختار شيخ المافيا ضحية واحدة. إذا مات الشيخ، تختار المافيا العادية الضحية بدلاً منه. وتختار مافيا التسكيت لاعباً لا يستطيع الكلام نهاراً. ثم يحمي المسعف لاعباً ويفحص المحقق لاعباً آخر.',
  en: 'At night, the Mafia Boss chooses one victim. If the Boss is eliminated, a regular Mafia member takes over. The Silencer Mafia also chooses one player who cannot speak during the day. The Doctor protects a player and the Detective inspects another.',
  fr: 'La nuit, le Chef de la Mafia choisit une victime. S’il est éliminé, un Mafieux ordinaire prend le relais. Le Mafieux silencieux choisit aussi une personne qui ne pourra pas parler pendant la journée. Le Médecin protège une personne et le Détective en examine une autre.',
  es: 'Por la noche, el Jefe de la Mafia elige a una víctima. Si queda eliminado, una persona de la Mafia normal toma el relevo. La Mafia Silenciadora también elige a alguien que no podrá hablar durante el día. El Médico protege a una persona y el Detective investiga a otra.',
};

export function MafiaSession({ game, players, language, onExit, onAward, tournament, onRestartNight }: Props): JSX.Element {
  const copy = messages[language];
  const [matchNumber, setMatchNumber] = useState(0);
  const roles = useMemo(() => assignMafiaRoles(players), [players, matchNumber]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [roleIndex, setRoleIndex] = useState(0);
  const [alive, setAlive] = useState<readonly string[]>(players.map(player => player.id));
  const [mafiaTarget, setMafiaTarget] = useState('');
  const [silencerTarget, setSilencerTarget] = useState('');
  const [silencedTarget, setSilencedTarget] = useState('');
  const [doctorTarget, setDoctorTarget] = useState('');
  const [detectiveTarget, setDetectiveTarget] = useState('');
  const [dayResult, setDayResult] = useState('');
  const [winner, setWinner] = useState<'mafia' | 'town' | null>(null);
  const [voterIndex, setVoterIndex] = useState(0);
  const [voteTarget, setVoteTarget] = useState('');
  const [votes, setVotes] = useState<readonly string[]>([]);
  const [round, setRound] = useState(1);
  const tournamentAwarded = useRef(false);

  const roleFor = (id: string): MafiaRole => roles.find(item => item.playerId === id)?.role ?? 'citizen';
  const mafiaAssignments = roles.filter(item => isMafiaRole(item.role));
  const livingMafiaIds = mafiaAssignments.filter(item => alive.includes(item.playerId)).map(item => item.playerId);
  const nightKillerId = getNightKillerId(roles, alive);
  const silencerId = getLivingSilencerId(roles, alive);
  const doctor = roles.find(item => item.role === 'doctor' && alive.includes(item.playerId));
  const detective = roles.find(item => item.role === 'detective' && alive.includes(item.playerId));
  const currentRole = roleFor(players[roleIndex]?.id ?? '');
  const currentVoter = players.find(player => player.id === alive[voterIndex]);
  const activePlayers = players.filter(player => alive.includes(player.id));
  const silencedPlayer = activePlayers.find(player => player.id === silencedTarget);

  const awardMafiaWinner = (side: 'mafia' | 'town', survivors: readonly string[]) => {
    if (tournamentAwarded.current) return;
    tournamentAwarded.current = true;
    players
      .filter(player => survivors.includes(player.id) && (side === 'mafia' ? isMafiaRole(roleFor(player.id)) : !isMafiaRole(roleFor(player.id))))
      .forEach(player => onAward(player.name, 3, 'mafia'));
  };

  const finishResult = (nextAlive: readonly string[], message: string) => {
    setAlive(nextAlive);
    setDayResult(message);
    const outcome = determineMafiaWinner(roles, nextAlive);
    if (outcome) {
      setWinner(outcome);
      awardMafiaWinner(outcome, nextAlive);
      setPhase('result');
    } else {
      setPhase('day-report');
    }
  };

  const startNewMatch = () => {
    tournamentAwarded.current = false;
    setMatchNumber(value => value + 1);
    setPhase('intro');
    setRoleIndex(0);
    setAlive(players.map(player => player.id));
    setMafiaTarget('');
    setSilencerTarget('');
    setSilencedTarget('');
    setDoctorTarget('');
    setDetectiveTarget('');
    setDayResult('');
    setWinner(null);
    setVoterIndex(0);
    setVoteTarget('');
    setVotes([]);
    setRound(1);
  };

  const startRoles = () => {
    setRoleIndex(0);
    setPhase('role-handoff');
  };

  const revealRole = () => setPhase('role-card');

  const nextRole = () => {
    if (roleIndex < players.length - 1) {
      setRoleIndex(index => index + 1);
      setPhase('role-handoff');
    } else {
      setPhase('night-intro');
    }
  };

  const resolveNightNow = (targetId: string | null = mafiaTarget || null) => {
    const outcome = resolveNight(targetId, doctorTarget || null, alive);
    const nextAlive = outcome.eliminatedPlayerId ? alive.filter(id => id !== outcome.eliminatedPlayerId) : alive;
    const resultText = outcome.eliminatedPlayerId
      ? `${players.find(player => player.id === outcome.eliminatedPlayerId)?.name ?? ''} · ${copy.eliminated} · ${roleText[language][roleFor(outcome.eliminatedPlayerId)]}`
      : targetId && outcome.saved
        ? copy.saved
        : ({
            ar: 'لم يُقتل أحد هذه الليلة.',
            en: 'No one was killed tonight.',
            fr: 'Personne n’a été tué cette nuit.',
            es: 'Nadie fue eliminado esta noche.',
          }[language]);
    const silenceStillApplies = silencedTarget && nextAlive.includes(silencedTarget);
    const silenceText = silenceStillApplies
      ? ({
          ar: `ممنوع من الكلام اليوم: ${players.find(player => player.id === silencedTarget)?.name ?? ''}`,
          en: `Silenced for today: ${players.find(player => player.id === silencedTarget)?.name ?? ''}`,
          fr: `Ne peut pas parler aujourd’hui : ${players.find(player => player.id === silencedTarget)?.name ?? ''}`,
          es: `No puede hablar hoy: ${players.find(player => player.id === silencedTarget)?.name ?? ''}`,
        }[language])
      : '';
    finishResult(nextAlive, [resultText, silenceText].filter(Boolean).join(' · '));
  };

  const proceedAfterMafiaAction = (targetId: string | null) => {
    setMafiaTarget(targetId ?? '');
    if (silencerId) {
      setPhase('silencer-handoff');
    } else if (targetId && doctor) {
      setPhase('doctor-handoff');
    } else if (detective) {
      setPhase('detective-handoff');
    } else {
      resolveNightNow(targetId);
    }
  };

  const proceedAfterSilencerAction = (targetId: string | null) => {
    if (targetId && doctor) {
      setPhase('doctor-handoff');
    } else if (detective) {
      setPhase('detective-handoff');
    } else {
      resolveNightNow(targetId);
    }
  };

  const beginNight = () => {
    setMafiaTarget('');
    setSilencerTarget('');
    setSilencedTarget('');
    setDoctorTarget('');
    setDetectiveTarget('');
    if (nightKillerId) {
      setPhase('mafia-handoff');
    } else if (silencerId) {
      setPhase('silencer-handoff');
    } else if (detective) {
      setPhase('detective-handoff');
    } else {
      resolveNightNow(null);
    }
  };

  const chooseMafiaTarget = () => {
    if (!mafiaTarget || !nightKillerId) return;
    const target = resolveMafiaActionTarget(mafiaTarget, alive, livingMafiaIds);
    proceedAfterMafiaAction(target);
  };

  const chooseSilencerTarget = () => {
    if (!silencerTarget || !silencerId) return;
    const target = resolveMafiaActionTarget(silencerTarget, alive, livingMafiaIds);
    setSilencedTarget(target);
    proceedAfterSilencerAction(mafiaTarget || null);
  };

  const chooseDoctorTarget = () => {
    if (!doctorTarget) return;
    if (detective) setPhase('detective-handoff');
    else resolveNightNow();
  };

  const chooseDetectiveTarget = () => {
    if (!detectiveTarget) return;
    setPhase('detective-result');
  };

  const closeInvestigation = () => resolveNightNow();

  const startVote = () => {
    setVotes([]);
    setVoterIndex(0);
    setVoteTarget('');
    setPhase('vote-handoff');
  };

  const castVote = () => {
    if (!voteTarget) return;
    const next = [...votes, voteTarget];
    setVotes(next);
    setVoteTarget('');
    if (voterIndex < alive.length - 1) {
      setVoterIndex(index => index + 1);
      setPhase('vote-handoff');
      return;
    }
    const result = resolveTownVote(alive, next, alive);
    const removed = result.winner;
    const nextAlive = removed ? alive.filter(id => id !== removed) : alive;
    const text = removed
      ? `${players.find(player => player.id === removed)?.name ?? ''} · ${copy.eliminated} · ${roleText[language][roleFor(removed)]}`
      : copy.tie;
    setDayResult(text);
    setAlive(nextAlive);
    const outcome = determineMafiaWinner(roles, nextAlive);
    if (outcome) {
      setWinner(outcome);
      awardMafiaWinner(outcome, nextAlive);
      setPhase('result');
    } else {
      setPhase('vote-result');
    }
  };

  const nightTargetList = () => activePlayers.filter(player => !isMafiaRole(roleFor(player.id)));
  const actionPlayerName = (id: string | null) => players.find(player => player.id === id)?.name ?? '';
  const silenceNotice = silencedPlayer
    ? ({
        ar: `${silencedPlayer.name} ممنوع من الكلام خلال هذا النهار، لكنه يستطيع التصويت.`,
        en: `${silencedPlayer.name} cannot speak during this day, but may still vote.`,
        fr: `${silencedPlayer.name} ne peut pas parler aujourd’hui, mais peut toujours voter.`,
        es: `${silencedPlayer.name} no puede hablar durante el día, pero sí puede votar.`,
      }[language])
    : '';

  return (
    <section className="session-screen mafia-session">
      <header className="session-topbar">
        <button className="back-button" onClick={onExit}><span>‹</span>{copy.backGames}</button>
        <div className="session-brand"><img src="/brand/fable-mark.svg" alt=""/><span>FABLE</span></div>
        <span className="session-cycle">{String(round).padStart(2, '0')}</span>
      </header>
      <div className="session-title-row"><GameArt gameId={game.id}/><div><span className="eyebrow">FABLE STRATEGY</span><h1>{game.name[language]}</h1></div></div>

      {phase === 'intro' && <div className="session-card session-intro"><span className="session-emblem">✦</span><span className="eyebrow">{copy.players} · {players.length}</span><h2>{game.name[language]}</h2><p>{game.description[language]}</p><div className="session-note">{copy.private}</div><GameRulesPanel gameId="mafia" language={language}/><button className="primary-button" onClick={startRoles}>{copy.start} <span>↗</span></button></div>}

      {phase === 'role-handoff' && <div className="session-card handoff-card"><span className="step-label">{roleIndex + 1}/{players.length}</span><p>{copy.pass}</p><strong className="handoff-player">{players[roleIndex]?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={revealRole}>{copy.reveal} <span>↗</span></button></div>}

      {phase === 'role-card' && <div className="session-card private-card">
        <span className="eyebrow">{copy.players} · {roleIndex + 1}</span>
        <h2>{players[roleIndex]?.name}</h2>
        <div className={`role-badge ${isMafiaRole(currentRole) ? 'role-mafia' : ''} role-${currentRole}`}>{roleText[language][currentRole]}</div>
        {isMafiaRole(currentRole) && <p>{(() => {
          const teammates = mafiaAssignments
            .filter(item => item.playerId !== players[roleIndex]?.id)
            .map(item => actionPlayerName(item.playerId))
            .join(language === 'ar' ? '، ' : ' · ');
          if (!teammates) return ({
            ar: 'أنت عضو المافيا الوحيد.',
            en: 'You are the only Mafia member.',
            fr: 'Tu es le seul membre de la Mafia.',
            es: 'Eres el único miembro de la Mafia.',
          })[language];
          return ({
            ar: 'فريق المافيا: ' + teammates,
            en: 'Your Mafia team: ' + teammates,
            fr: 'Ton équipe Mafia : ' + teammates,
            es: 'Tu equipo de Mafia: ' + teammates,
          })[language];
        })()}</p>}
        <p>{roleInstructions[language][currentRole]}</p>
        <p>{copy.private}</p>
        <button className="primary-button" onClick={nextRole}>{roleIndex === players.length - 1 ? copy.continue : copy.next} <span>↗</span></button>
      </div>}

      {phase === 'night-intro' && <div className="session-card"><span className="eyebrow">{copy.night} · {round}</span><h2>{copy.night}</h2><p>{nightInstructions[language]}</p><button className="primary-button" onClick={beginNight}>{copy.continue} <span>↗</span></button></div>}

      {phase === 'mafia-handoff' && <div className="session-card handoff-card"><span className="eyebrow">{copy.night} · {roleText[language][roleFor(nightKillerId ?? '')]}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(nightKillerId)}</strong><small>{copy.private}</small><button className="primary-button" onClick={() => setPhase('mafia-action')}>{copy.continue}</button></div>}

      {phase === 'mafia-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language][roleFor(nightKillerId ?? '')]}</span>
        <h2>{actionPlayerName(nightKillerId)}</h2>
        <p>{roleInstructions[language][roleFor(nightKillerId ?? '')]}</p>
        <div className="choice-list">{nightTargetList().map(player => <button key={player.id} className={mafiaTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setMafiaTarget(player.id)}><span>{player.name}</span><i>{mafiaTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!mafiaTarget} onClick={chooseMafiaTarget}>{copy.submit}</button>
      </div>}

      {phase === 'silencer-handoff' && <div className="session-card handoff-card"><span className="eyebrow">{roleText[language]['silencer-mafia']}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(silencerId)}</strong><small>{copy.private}</small><button className="primary-button" onClick={() => setPhase('silencer-action')}>{copy.continue}</button></div>}

      {phase === 'silencer-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['silencer-mafia']}</span>
        <h2>{actionPlayerName(silencerId)}</h2>
        <p>{roleInstructions[language]['silencer-mafia']}</p>
        <div className="choice-list">{nightTargetList().map(player => <button key={player.id} className={silencerTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setSilencerTarget(player.id)}><span>{player.name}</span><i>{silencerTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!silencerTarget} onClick={chooseSilencerTarget}>{copy.submit}</button>
      </div>}

      {phase === 'doctor-handoff' && <div className="session-card handoff-card"><span className="eyebrow">{copy.doctor}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(doctor?.playerId ?? null)}</strong><small>{copy.private}</small><button className="primary-button" onClick={() => setPhase('doctor-action')}>{copy.continue}</button></div>}

      {phase === 'doctor-action' && <div className="session-card">
        <span className="eyebrow">{copy.doctor}</span><h2>{copy.choose}</h2>
        <div className="choice-list">{activePlayers.map(player => <button key={player.id} className={doctorTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setDoctorTarget(player.id)}><span>{player.name}</span><i>{doctorTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!doctorTarget} onClick={chooseDoctorTarget}>{copy.continue}</button>
      </div>}

      {phase === 'detective-handoff' && <div className="session-card handoff-card"><span className="eyebrow">{copy.detective}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(detective?.playerId ?? null)}</strong><small>{copy.private}</small><button className="primary-button" onClick={() => setPhase('detective-action')}>{copy.continue}</button></div>}

      {phase === 'detective-action' && <div className="session-card">
        <span className="eyebrow">{copy.detective}</span><h2>{copy.choose}</h2>
        <div className="choice-list">{activePlayers.filter(player => player.id !== detective?.playerId).map(player => <button key={player.id} className={detectiveTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setDetectiveTarget(player.id)}><span>{player.name}</span><i>{detectiveTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!detectiveTarget} onClick={chooseDetectiveTarget}>{copy.investigated}</button>
      </div>}

      {phase === 'detective-result' && detectiveTarget && <div className="session-card"><span className="eyebrow">{copy.detective}</span><h2>{actionPlayerName(detectiveTarget)}</h2><div className="private-content">{roleText[language][roleFor(detectiveTarget)]}</div><p>{copy.private}</p><button className="primary-button" onClick={closeInvestigation}>{copy.continue}</button></div>}

      {phase === 'day-report' && <div className="session-card"><span className="eyebrow">{copy.day} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p>{silenceNotice && <div className="session-note silence-notice">{silenceNotice}</div>}<div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div><button className="primary-button" onClick={() => setPhase('day-discussion')}>{copy.continue}</button></div>}

      {phase === 'day-discussion' && <div className="session-card"><span className="eyebrow">{copy.day} · {round}</span><h2>{copy.vote}</h2><p>{({ ar: 'ناقشوا ما حدث، ثم مرّروا الهاتف للتصويت.', en: 'Discuss what happened, then pass the phone to vote.', fr: 'Discutez de la nuit, puis faites passer le téléphone pour voter.', es: 'Comentad lo ocurrido y pasad el teléfono para votar.' })[language]}</p>{silenceNotice && <div className="session-note silence-notice">{silenceNotice}</div>}<button className="primary-button" onClick={startVote}>{copy.vote} <span>↗</span></button></div>}

      {phase === 'vote-handoff' && <div className="session-card handoff-card"><span className="eyebrow">{copy.vote} · {voterIndex + 1}/{alive.length}</span><p>{copy.pass}</p><strong className="handoff-player">{currentVoter?.name}</strong><small>{copy.private}</small>{currentVoter?.id === silencedTarget && <div className="session-note silence-notice">{({ ar: 'يمكنك التصويت، لكن لا تتكلم في هذا النهار.', en: 'You may vote, but do not speak during this day.', fr: 'Tu peux voter, mais ne parle pas aujourd’hui.', es: 'Puedes votar, pero no hables durante el día.' })[language]}</div>}<button className="primary-button" onClick={() => setPhase('vote')}>{copy.continue}</button></div>}

      {phase === 'vote' && <div className="session-card"><span className="eyebrow">{copy.vote} · {voterIndex + 1}/{alive.length}</span><h2>{currentVoter?.name}</h2>{currentVoter?.id === silencedTarget && <div className="session-note silence-notice">{({ ar: 'صوّت من دون كلام.', en: 'Cast your vote without speaking.', fr: 'Vote sans parler.', es: 'Vota sin hablar.' })[language]}</div>}<div className="choice-list">{activePlayers.filter(player => player.id !== currentVoter?.id).map(player => <button key={player.id} className={voteTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(player.id)}><span>{player.name}</span><i>{voteTarget === player.id ? '✓' : ''}</i></button>)}</div><button className="primary-button" disabled={!voteTarget} onClick={castVote}>{copy.submit}</button></div>}

      {phase === 'vote-result' && <div className="session-card"><span className="eyebrow">{copy.vote} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p><div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div><button className="primary-button" onClick={() => { setRound(value => value + 1); setPhase('night-intro'); }}>{copy.night} <span>↗</span></button></div>}

      {phase === 'result' && <div className="session-card result-card"><span className="result-spark">✦</span><span className="eyebrow">{copy.result}</span><h2>{winner === 'mafia' ? copy.mafia : copy.citizen}</h2><p>{winner === 'mafia' ? (language === 'ar' ? 'سيطرت المافيا على المدينة.' : 'The Mafia has taken control.') : (language === 'ar' ? 'كشف المواطنون جميع أفراد المافيا.' : 'The town uncovered every Mafia member.')}</p><div className="result-list">{players.map(player => <div key={player.id}><span>{player.name}</span><strong>{roleText[language][roleFor(player.id)]}</strong></div>)}</div>{tournament.length > 0 && <div className="result-list tournament-result-list">{tournament.slice(0, 5).map((entry, index) => <div key={entry.playerName}><span>{index + 1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}<RoundCompletionActions language={language} onRepeatGame={startNewMatch} onChangeGame={onExit} onRestartNight={onRestartNight}/></div>}

      <footer className="session-footer"><span>{copy.players}: {activePlayers.length}/{players.length}</span><span>{copy.round} {round}</span></footer>
    </section>
  );
}
