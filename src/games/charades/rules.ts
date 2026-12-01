export function scoreCharade(guessed:boolean,streak:number):{points:number;nextStreak:number} {
  if(!guessed)return {points:0,nextStreak:0};
  const safeStreak=Number.isSafeInteger(streak)?Math.max(0,streak):0;
  return {
    points:1+Math.min(2,safeStreak),
    nextStreak:Math.min(Number.MAX_SAFE_INTEGER,safeStreak+1),
  };
}