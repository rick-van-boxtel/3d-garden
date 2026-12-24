// How much a gust may cost. Between gusts the picture is still, sharp and costs nothing.
// During a gust it is redrawn about thirty times per second, like while walking. A phone
// that cannot keep up gives in step by step: first the shadows move less often, then the
// picture gets a little coarser, and only at the end the wind stops. `level` remembers
// what the previous visit found out.
export function breeze(top,level=0){
  const low=Math.max(1,top-.5)
  const steps=[{sharp:top,shadow:2,pause:30},{sharp:top,shadow:4,pause:30},{sharp:low,shadow:4,pause:30},
    {sharp:low,shadow:0,pause:30},{sharp:low,shadow:0,pause:46},{sharp:low,shadow:0,pause:Infinity}]
  level=Math.max(0,Math.min(steps.length-2,Math.floor(level)||0))
  let last=0,drawn=0,sum=0,late=0,far=0,count=0,fresh=true
  return {
    get level(){return level},
    get sharp(){return steps[level].sharp},
    get blows(){return steps[level].pause<Infinity},
    // Time for the next picture? A little early is fine, screens do not refresh evenly.
    due(t){return t-last>=steps[level].pause-3},
    // Nothing moves. The next picture says nothing about the speed.
    still(){fresh=true},
    // Call after each picture. Returns true when the shadows should move along next time.
    drew(t,calm){
      const gap=t-last
      last=t
      // Only pictures in one gust, without walking or playing, tell something.
      if(!calm||fresh||gap>2500)sum=late=far=count=0
      else{
        sum+=gap
        if(gap>steps[level].pause+15)late++
        if(gap>steps[level].pause*2+6)far++
        // Judge most pictures instead of the average, one hiccup means nothing.
        // When every single one takes twice as long, six are enough to be sure.
        const hopeless=++count===6&&far===6
        if(hopeless||count===20||sum>3000){
          if(late>count*.6&&level<steps.length-1)level++
          sum=late=far=count=0
        }
      }
      fresh=!calm
      const {shadow}=steps[level]
      return shadow>0&&++drawn%shadow===0
    }
  }
}
