export function scoreCharade(guessed:boolean,streak:number):{points:number;nextStreak:number} {
  if(!Number.isSafeInteger(streak)||streak<0)throw new RangeError('Charades streak must be a non-negative integer.');
  return guessed?{points:1+Math.min(2,streak),nextStreak:streak+1}:{points:0,nextStreak:0};
}