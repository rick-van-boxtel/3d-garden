// How much the wind may cost. At rest the picture is redrawn about thirty times per second
// on every pixel of the screen. A phone that cannot keep up gives in step by step: first
// the shadows move less often, then the picture gets a little coarser, and only at the end
// the wind stops and the picture is still and sharp again.
export function breeze(best,top){
  const middle=(best+top)/2
  const steps=[{sharp:best,shadow:2,pause:30},{sharp:best,shadow:4,pause:30},{sharp:middle,shadow:4,pause:30},
    {sharp:top,shadow:4,pause:30},{sharp:top,shadow:0,pause:30},{sharp:top,shadow:0,pause:46},{sharp:best,shadow:0,pause:Infinity}]
  let level=0,last=0,drawn=0,sum=0,late=0,count=0
  return {
    get level(){return level},
    get sharp(){return steps[level].sharp},
    get blows(){return steps[level].pause<Infinity},
    // Time for the next picture? A little early is fine, screens do not refresh evenly.
    due(t){return t-last>=steps[level].pause-3},
    // Call after each picture. Returns true when the shadows should move along next time.
    drew(t,calm){
      const gap=t-last
      last=t
      // Only pictures at rest that follow each other tell something about the speed.
      if(!calm||gap>2500)sum=late=count=0
      else{
        sum+=gap
        if(gap>steps[level].pause+15)late++
        // Judge most pictures instead of the average, one hiccup means nothing.
        if(++count===30||sum>4000){
          if(late>count*.6&&level<steps.length-1)level++
          sum=late=count=0
        }
      }
      const {shadow}=steps[level]
      return shadow>0&&++drawn%shadow===0
    }
  }
}
