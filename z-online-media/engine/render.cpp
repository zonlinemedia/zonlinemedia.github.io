// Native C++17 CPU renderer. Input: little-endian indexed mesh + camera.
// Output: straight-alpha sRGB RGBA8. Only the lossless file container is packed externally.
#define SAQL_RENDERER
#include "saql.hpp"
#include <vector>
#include <algorithm>
#include <cstdint>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
using namespace saql;
using namespace std;
template<typename T> T get(){T x;if(fread(&x,sizeof x,1,stdin)!=1) exit(3);return x;}
float f(){return get<float>();}
V readV(){return {f(),f(),f()};}
double dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V rotate(V v,V a,double t){return v*cos(t)+a.cross(v)*sin(t)+a*(dot(v,a)*(1-cos(t)));}
double sat(double x){return clamp(x,0.,1.);}
struct Vert{V p,n;double ao,shade;};
struct Surface{vector<Vert> v;vector<unsigned> idx;V color;double rough,metal;int tex=-1;bool grad=false;};
struct Tex{unsigned w,h;vector<unsigned char> d;};
struct Point{double x,y,z;};
struct Pixel{float r,g,b,alpha;};
constexpr int S=1536,AA=2;
const V key=V{-.72,1.,.75}.unit(),axisX=V{0,1,0}.cross(key).unit(),up=key.cross(axisX);
vector<float> shadeMap(S*S,-1e9);
double lightScale;
Point shadow(V p){return {S*.5+lightScale*dot(p,axisX),S*.5+lightScale*dot(p,up),dot(p,key)};}
double visibility(V p,double cosine){
    auto q=shadow(p);
    double bias=(1.35+3*(1-fabs(cosine)))/lightScale;
    int lit=0;
    for(int j=-2;j<=2;++j)for(int i=-2;i<=2;++i){
        int x=int(q.x)+i,y=int(q.y)+j;
        if(x<0||x>=S||y<0||y>=S||shadeMap[y*S+x]<q.z+bias)lit++;
    }
    return lit/25.;
}
template<class Draw>void triangle(Point a,Point b,Point c,int W,int H,Draw draw){
    double bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-by*cx;
    if(abs(det)<1e-10)return;
    int x0=max(0,(int)floor(min({a.x,b.x,c.x}))),x1=min(W-1,(int)ceil(max({a.x,b.x,c.x})));
    int y0=max(0,(int)floor(min({a.y,b.y,c.y}))),y1=min(H-1,(int)ceil(max({a.y,b.y,c.y})));
    for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
        double dx=x+.5-a.x,dy=y+.5-a.y;
        double v=(dx*cy-dy*cx)/det,w=(bx*dy-by*dx)/det,u=1-v-w;
        if(u>=-1e-8&&v>=-1e-8&&w>=-1e-8)draw(y*W+x,u,v,w);
    }
}
Pixel light(V p,V n,V eye,const Surface &m,double ao,double tint){
    V v=(eye-p).unit();
    if(dot(n,v)<0)n=n*(-1);
    V r=n*(2*dot(v,n))-v;
    double nv=sat(dot(n,v)),k=dot(n,key),vis=visibility(p,k);
    double soft=.425+.115*n.y+.14*n.z+.075*n.x;
    double wrap=.22*m.rough*(1-m.metal);
    double diff=(soft+wrap+.76*sat(k*.75+.25)*(.38+.62*vis))*(.61+.39*ao)*tint;
    double gloss=pow(sat(dot(r,key)),4+112*pow(1-m.rough,2));
    double edge=pow(sat(dot(r,V{.8,.46,-.39}.unit())),3+46*pow(1-m.rough,2));
    double spec=(.26+.15*r.y+(5*gloss*vis+2.25*edge)*(1-.78*m.rough))*(.4+.6*ao);
    auto channel=[&](double c,double warm){
        double f0=.036*(1-m.metal)+c*m.metal;
        double base=c*diff*(1-m.metal)*warm+(f0+(1-f0)*pow(1-nv,5))*.85*spec;
        return float(base<.76?base:1.-.24*exp(-4.166667*(base-.76)));
    };
    return {channel(m.color.x,1.03),channel(m.color.y,1.),channel(m.color.z,.986),1};
}
int main(){
#ifdef _WIN32
    _setmode(_fileno(stdin),_O_BINARY);_setmode(_fileno(stdout),_O_BINARY);
#endif
    int W=get<unsigned>()*AA,H=get<unsigned>()*AA,N=get<unsigned>();
    if(W<=0||H<=0||W>8192||H>8192||N<1||N>100000)return 3;
    double yaw=f(),pitch=f(),dist=f(),extent=.01;
    V eye{0,0,dist};
    auto orbit=[&](V x){return rotate(rotate(x,{0,1,0},yaw),{1,0,0},pitch);};
    // Screens: rough<0, colour field = texture index, ao/shade carry u/v. Textures are the client's own video frames.
    vector<Tex> texs(get<unsigned>());
    for(auto&t:texs){t.w=get<unsigned>();t.h=get<unsigned>();t.d.resize(t.w*t.h*3);if(fread(t.d.data(),1,t.d.size(),stdin)!=t.d.size())return 3;}
    vector<Surface> scene(N);
    for(auto &m:scene){
        unsigned n=get<unsigned>(),q=get<unsigned>(),c=get<unsigned>();
        if(n<3||n>5000000||q%3||q>30000000)return 3;
        m.rough=f();m.metal=f();
        auto linear=[](unsigned x){return pow((x&255)/255.,2.2);};
        m.color={linear(c>>16),linear(c>>8),linear(c)};
        if(m.rough<0){m.tex=c;m.rough=.2;if(m.tex>=(int)texs.size())return 3;}
        if(m.metal>1){m.grad=true;m.metal=0;}
        V pivot=readV(),travel=readV(),axis=readV();double angle=f(),t=f();
        m.v.resize(n);m.idx.resize(q);
        for(auto &w:m.v){
            w.p=orbit(rotate(readV()-pivot,axis,angle*t)+pivot+travel*t);
            w.n=orbit(rotate(readV(),axis,angle*t));
            if(m.metal>=0)extent=max(extent,sqrt(dot(w.p,w.p)));
            if(w.p.z>=dist-.1){fprintf(stderr,"Increase camera distance\n");return 4;}
        }
        for(auto &w:m.v){w.ao=f();w.shade=f();}
        for(auto &i:m.idx){i=get<unsigned>();if(i>=n)return 3;}
    }
    stable_partition(scene.begin(),scene.end(),[](const Surface&m){return m.metal>=0;});
    lightScale=.485*S/extent;
    for(auto &m:scene)if(m.metal>=0)for(size_t j=0;j<m.idx.size();j+=3){
        auto a=shadow(m.v[m.idx[j]].p),b=shadow(m.v[m.idx[j+1]].p),c=shadow(m.v[m.idx[j+2]].p);
        triangle(a,b,c,S,S,[&](int i,double u,double v,double w){
            shadeMap[i]=max(shadeMap[i],float(u*a.z+v*b.z+w*c.z));
        });
    }
    vector<Pixel> pixels(W*H);vector<float> depth(W*H,0);
    auto project=[&](V p){double z=1/(dist-p.z);return Point{W*.5+1.3*H*p.x*z,H*.5-1.3*H*p.y*z,z};};
    for(auto &m:scene)for(size_t j=0;j<m.idx.size();j+=3){
        const auto &A=m.v[m.idx[j]],&B=m.v[m.idx[j+1]],&C=m.v[m.idx[j+2]];
        auto a=project(A.p),b=project(B.p),c=project(C.p);
        triangle(a,b,c,W,H,[&](int i,double u,double v,double w){
            u*=a.z;v*=b.z;w*=c.z;double z=u+v+w;
            if(z<=depth[i])return;
            depth[i]=float(z);u/=z;v/=z;w/=z;
            V p=A.p*u+B.p*v+C.p*w,n=A.n*u+B.n*v+C.n*w;
            if(dot(n,n)<1e-16)n=A.n;
            if(m.metal<0){double ao=A.ao*u+B.ao*v+C.ao*w,vis=visibility(p,.8);double al=sat(1-(.25+.75*ao)*(.62+.38*vis))*.92;
                pixels[i]={float(m.color.x*al),float(m.color.y*al),float(m.color.z*al),float(al)};return;}
            double s0=A.ao*u+B.ao*v+C.ao*w,s1=A.shade*u+B.shade*v+C.shade*w;
            if(m.tex>=0){const Tex&t=texs[m.tex];double x=sat(s0)*(t.w-1),y=sat(s1)*(t.h-1);int X=min((int)x,(int)t.w-2),Y=min((int)y,(int)t.h-2);x-=X;y-=Y;
                double q[3];for(int k=0;k<3;k++){auto g=[&](int a,int b){return pow(t.d[((Y+b)*t.w+X+a)*3+k]/255.,2.2);};q[k]=(g(0,0)*(1-x)+g(1,0)*x)*(1-y)+(g(0,1)*(1-x)+g(1,1)*x)*y;}
                V e=(eye-p).unit(),nn=n.unit();double fr=.05*pow(1-sat(fabs(dot(nn,e))),3);pixels[i]={float(q[0]+fr),float(q[1]+fr),float(q[2]+fr),1};return;}
            if(m.grad){Surface g=m;double k=sat(s1);V hi{.246,.117,.0024};g.color=m.color*(1-k)+hi*k;pixels[i]=light(p,n.unit(),eye,g,s0,1);return;}
            pixels[i]=light(p,n.unit(),eye,m,s0,s1);
        });
    }
    int count=0;
    vector<unsigned char> row(W/AA*4);
    for(int y=0;y<H;y+=AA){
        for(int x=0;x<W;x+=AA){
            double r=0,g=0,b=0,a=0;
            for(int j=0;j<AA;j++)for(int i=0;i<AA;i++){
                auto p=pixels[(y+j)*W+x+i];r+=p.r;g+=p.g;b+=p.b;a+=p.alpha;
            }
            auto enc=[&](double c){return a?int(.5+255*pow(sat(c/a),1/2.2)):0;};
            int o=4*x/AA;
            row[o]=enc(r);row[o+1]=enc(g);row[o+2]=enc(b);
            row[o+3]=int(.5+255*a/(AA*AA));if(a)++count;
        }
        if(fwrite(row.data(),1,row.size(),stdout)!=row.size())return 6;
    }
    return count?0:5;
}

