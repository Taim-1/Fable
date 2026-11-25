export function scoreCharade(guessed:boolean,streak:number):{points:number;nextStreak:number} {
  return guessed?{points:1+Math.min(2,Math.max(0,streak)),nextStreak:streak+1}:{points:0,nextStreak:0};
}