#include<bits/stdc++.h>
using namespace std;
#ifndef VARIANTS
#define VARIANTS 12
#endif
constexpr int K=VARIANTS, ALL=(1<<K)-1;
struct V{
 float x,y,z;
 float& operator[](int i){return i==0?x:i==1?y:z;}
 V operator-(V a)const{return{x-a.x,y-a.y,z-a.z};}
 V operator+(V a)const{return{x+a.x,y+a.y,z+a.z};}
 V operator*(float s)const{return{x*s,y*s,z*s};}
 V cross(V a)const{return {y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x};}
 float dot(V a)const{return x*a.x+y*a.y+z*a.z;}
};
struct Tri{int m;float rank;V a,b,c;};
vector<Tri> ts;
struct Node{V lo,hi;int l,r,mask;float rank;};
vector<Node> tree;
int build(int a,int b){
 Node n={{1e6,1e6,1e6},{-1e6,-1e6,-1e6},-a-1,b,0,1};
 for(int i=a;i<b;i++){
 auto&t=ts[i];n.mask|=(int)t.m;n.rank=min(n.rank,t.rank);
 for(auto v:{t.a,t.b,t.c})for(int j=0;j<3;j++){n.lo[j]=min(n.lo[j],v[j]);n.hi[j]=max(n.hi[j],v[j]);}
 }
 if(b-a>6){
 V h=n.hi-n.lo;int j=h.x>h.y?0:1;if(h.z>h[j])j=2;
 int mid=(a+b)/2;
 nth_element(ts.begin()+a,ts.begin()+mid,ts.begin()+b,[j](Tri&x,Tri&y){return x.a[j]+x.b[j]+x.c[j]<y.a[j]+y.b[j]+y.c[j];});
 n.l=build(a,mid);n.r=build(mid,b);
 }
 tree.push_back(n);return tree.size()-1;
}
// Annual canes have rank -2 and are absent between pruning and new growth.
struct Ray{
 V o,d,inv;int active;float leaf;bool canes;
 void walk(int k){
 auto &n=tree[k];if(!(n.mask&active)||n.rank>leaf)return;
 V u=n.lo-o,w=n.hi-o;
 float x=u.x*inv.x,X=w.x*inv.x,y=u.y*inv.y,Y=w.y*inv.y,z=u.z*inv.z,Z=w.z*inv.z;
 if(max(max(0.f,min(z,Z)),max(min(x,X),min(y,Y)))>min(max(z,Z),min(max(x,X),max(y,Y))))return;
 if(n.l>=0){walk(n.l);if(active)walk(n.r);return;}
 for(int j=-n.l-1;j<n.r;j++){
 auto&t=ts[j];int m=t.m;if(!(m&active)||t.rank>leaf||(t.rank==-2&&!canes))continue;
 V p=d.cross(t.c);float det=t.b.dot(p);if(abs(det)<1e-10)continue;
 V s=o-t.a;float a=s.dot(p)/det;if(a<0||a>1)continue;
 V q=s.cross(t.b);float b=q.dot(d)/det;if(b<0||a+b>1)continue;
 if(t.c.dot(q)/det>1e-5)active&=~m;
 }
 }
};
int test(V o,V d,float leaf,bool canes,int mask=ALL){
 Ray r={o,d,{1/d.x,1/d.y,1/d.z},mask,leaf,canes};r.walk(tree.size()-1);return r.active;
}
bool glass(float x,float y){
 if(y<.15||y>2.46)return false;
 return (x>4.902&&x<5.6855)||(x>5.7495&&x<6.593)||(x>7.602&&x<8.423)||(x>6.698&&x<7.497&&y>.193&&y<2.417);
}
double frac(double v){return v-floor(v);}
struct Sun{int b,i,t;float leaf;int canes;V d;};
int main(int argc,char**argv){
 ifstream f("mesh",ios::binary);Tri tr;while(f.read((char*)&tr,sizeof(tr)))ts.push_back(tr);
 if(ts.empty())return 1;
 build(0,ts.size());for(auto&t:ts){t.b=t.b-t.a;t.c=t.c-t.a;}
 vector<Sun> sun;Sun s;ifstream file("sun.txt");while(file>>s.b>>s.i>>s.t>>s.leaf>>s.canes>>s.d.x>>s.d.y>>s.d.z)sun.push_back(s);
 if(sun.empty())return 1;
 int days=0;for(auto&r:sun)days=max(days,r.i+1);
 const int W=108,H=106;int N=argc>1?atoi(argv[1]):3000;
 vector<array<double,K>> through(sun.size()),table(sun.size()),floorArea(sun.size());
 const bool beamOnly=argc>2&&string(argv[2])=="--beam";
 // The walk needs only the table and sky at the glazing, not a floor map.
 const bool walkOnly=argc>2&&string(argv[2])=="--walk";
 vector<int> maps(beamOnly||walkOnly?0:days*K*W*H,0);
 #pragma omp parallel for schedule(dynamic)
 for(int i=0;i<sun.size();i++){
 auto [b,md,t,l,canes,d]=sun[i];int count=0;
 int n=walkOnly?0:(b==182?N:N/3);
 for(int j=0;j<n;j++){
 float x=4.902+3.521*frac(j*.7548776662+.137*i),y=.15+2.31*frac(j*.569840291+.296*i);
 if(!glass(x,y))continue;
 int m=test({x,y,-.08},d,l,canes);count++;
 for(int k=0;k<K;k++)through[i][k]+=(m>>k&1);
 }
 if(count)for(double&v:through[i])v/=count;
 if(beamOnly||b!=182)continue;
 {
 // Sun on the horizontal tabletop, 12-16h statistics are computed downstream.
 for(int j=0;j<240;j++){
 float x=5.225+2.4*(frac(j*.7548776662+.17*i)-.5),z=1.95+.95*(frac(j*.569840291+.26*i)-.5);
 int m=test({x,.815f,z},d,l,canes);
 for(int k=0;k<K;k++)table[i][k]+=(m>>k&1)/240.;
 }}
 if(walkOnly)continue;
 for(int v=0;v<H;v++){
 float z=-.35f-.05f*(v+.5f);float u=(-.08f-z)/d.z,h=.1f+d.y*u;
 if(h>2.46)break;
 for(int a=0;a<W;a++){
 float x=9.335f-(a+.5f)*.05f;
 if(!glass(x+u*d.x,h))continue;
 int m=test({x,.10f,z},d,l,canes);
 for(int k=0;k<K;k++)if((m>>k)&1){
 floorArea[i][k]+=.0025;
 int j=((md*K+k)*H+v)*W+a;
 #pragma omp atomic
 maps[j]+=10;
 }
 }
 }
 }
 ofstream result("sun.csv");
 for(int i=0;i<sun.size();i++){
 auto [b,md,t,l,canes,d]=sun[i];
 for(int k=0;k<K;k++)result<<b<<','<<md<<','<<t<<','<<l<<','<<d.z<<','<<k<<','<<through[i][k]<<','<<table[i][k]<<','<<floorArea[i][k]<<'\n';
 }
 if(beamOnly)return 0;
 if(!walkOnly){ofstream out("maps",ios::binary);out.write((char*)maps.data(),maps.size()*sizeof(int));}
 ofstream dif("sky.csv");
 // Uniform sky solid angles, CIE overcast luminance proportional to 1+2 sin(altitude).
 vector<array<double,K>> sky(days*5);
 #pragma omp parallel for schedule(dynamic)
 for(int idx=0;idx<days*5;idx++){
 int md=idx/5,zone=idx%5;
 if(walkOnly&&zone)continue;
 float l=0;bool canes=false;for(auto&r:sun)if(r.i==md){l=r.leaf;canes=r.canes;break;}
 mt19937 gen(33+zone);uniform_real_distribution<float> rnd(0,1);
 int n=zone?N*14:N*60;
 for(int i=0;i<n;i++){
 float x=4.902+3.521*rnd(gen),y=.15+2.31*rnd(gen);
 if(!glass(x,y))continue;
 V origin={x,y,-.08},d;double weight;
 if(!zone){
 float az=M_PI*(rnd(gen)-.5),v=rnd(gen),r=sqrt(1-v*v);
 d={sin(az)*r,v,cos(az)*r};weight=d.z*(1+2*v);
 }else{
 V point={float(9.335-5.4*rnd(gen)),.9f,float(-.35-zone)};
 d=origin-point;origin=point;if(d.y<=0)continue;
 float r2=d.dot(d);d=d*(1/sqrt(r2));weight=d.z*d.y*(1+2*d.y)/r2;
 }
 int m=test(origin,d,l,canes);
 for(int k=0;k<K;k++)if(m>>k&1)sky[idx][k]+=weight;
 }
 }
 for(int j=0;j<days*5;j++)for(int k=0;k<K;k++)dif<<j/5<<','<<j%5<<','<<k<<','<<sky[j][k]<<'\n';
}
