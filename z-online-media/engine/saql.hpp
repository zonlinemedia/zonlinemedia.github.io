#pragma once
// SAQL geometry, extended for this project: parts are collected in memory, built from
// filleted profiles with exact normals, then ambient occlusion is ray traced per group.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <string>
#include <algorithm>
#include <thread>
#include <atomic>
namespace saql {
constexpr double tau=6.283185307179586;
struct V {
    double x,y,z;
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(double k) const {return {x*k,y*k,z*k};}
    V cross(V b) const {return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    double dot(V b) const {return x*b.x+y*b.y+z*b.z;}
    V unit() const {
        double n=std::sqrt(x*x+y*y+z*z);
        if(!(n>0)) {fprintf(stderr,"Degenerate vector\n");exit(2);}
        return *this*(1/n);
    }
};
#ifndef SAQL_RENDERER
struct P2{double x,y,nx,ny;};           // profile sample with outward normal
struct C2{double x,y,r;};               // profile corner with fillet radius
typedef std::vector<P2> Line;
// Outward normal is on the right of the travel direction (counter-clockwise outline).
inline Line fillet(const std::vector<C2>&c,bool closed,int seg=4){
    Line out;int n=c.size();
    for(int i=0;i<n;i++){
        const C2&b=c[i];
        bool end=!closed&&(i==0||i==n-1);
        const C2&a=c[(i+n-1)%n],&d=c[(i+1)%n];
        double ax=b.x-a.x,ay=b.y-a.y,al=std::hypot(ax,ay),dx=d.x-b.x,dy=d.y-b.y,dl=std::hypot(dx,dy);
        ax/=al;ay/=al;dx/=dl;dy/=dl;
        if(end){ if(i==0)out.push_back({b.x,b.y,dy,-dx}); else out.push_back({b.x,b.y,ay,-ax}); continue; }
        double turn=std::atan2(ax*dy-ay*dx,ax*dx+ay*dy);
        double t=b.r*std::fabs(std::tan(turn/2));
        if(b.r<=0){out.push_back({b.x,b.y,ay,-ax});out.push_back({b.x,b.y,dy,-dx});continue;}
        t=std::min(t,std::min(al,dl)*.499);
        double r=t/std::fabs(std::tan(turn/2)),s=turn>0?1:-1;
        double cx=b.x-ax*t-ay*r*s,cy=b.y-ay*t+ax*r*s;
        for(int k=0;k<=seg;k++){
            double q=turn*k/seg,nx=ay*std::cos(q)+ax*std::sin(q),ny=-ax*std::cos(q)+ay*std::sin(q);
            out.push_back({cx+nx*r*s,cy+ny*r*s,nx,ny});
        }
    }
    if(closed)out.push_back(out[0]);
    return out;
}
struct Mesh{std::string id;unsigned color;double rough,metal;V pivot,travel,axis;double angle;bool moving;
    std::vector<V> p,n;std::vector<double> ao;std::vector<int> idx;};
struct Frame{V o{0,0,0},x{1,0,0},y{0,1,0},z{0,0,1};double k=1;
    V pt(V a)const{return o+(x*a.x+y*a.y+z*a.z)*k;}
    V dir(V a)const{return x*a.x+y*a.y+z*a.z;}
    Frame move(V a)const{Frame f=*this;f.o=pt(a);return f;}
    Frame scale(double q)const{Frame f=*this;f.k*=q;return f;}
    Frame turn(V a,double t)const{
        auto R=[&](V v){a=a.unit();return v*std::cos(t)+a.cross(v)*std::sin(t)+a*(a.dot(v)*(1-std::cos(t)));};
        Frame f=*this;f.x=dir(R({1,0,0}));f.y=dir(R({0,1,0}));f.z=dir(R({0,0,1}));return f;}
};
struct Scene {
    std::vector<Mesh> parts;Frame f;
    Scene& part(std::string id,unsigned color,double rough,double metal=0,V pivot={0,0,0},V travel={0,0,0},V axis={1,0,0},double angle=0){
        bool mv=travel.dot(travel)>0||angle!=0;
        parts.push_back({id,color,rough,metal,f.pt(pivot),f.dir(travel)*f.k,f.dir(axis).unit(),angle,mv,{},{},{},{}});return *this;}
    Scene& moving(){parts.back().moving=true;return *this;}
    template<class F>void grid(int nu,int nv,F fn){
        Mesh&m=parts.back();int o=m.p.size();
        for(int j=0;j<nv;j++)for(int i=0;i<nu;i++){auto q=fn(i,j);m.p.push_back(f.pt(q.first));m.n.push_back(f.dir(q.second).unit());}
        for(int j=0;j+1<nv;j++)for(int i=0;i+1<nu;i++){int a=o+j*nu+i,b=a+nu;
            for(int k:{a,a+1,b,b,a+1,b+1})m.idx.push_back(k);}
    }
    typedef std::pair<V,V> PN;
    // Solid of revolution about Y. Profile goes bottom to top, x is the radius.
    void revolve(const Line&l,int nu=40,double from=0,double arc=tau){
        grid(nu+1,l.size(),[&](int i,int j){double a=from+arc*i/nu;const P2&q=l[j];
            return PN{{q.x*std::cos(a),q.y,-q.x*std::sin(a)},{q.nx*std::cos(a),q.ny,-q.nx*std::sin(a)}};});}
    void lathe(const std::vector<C2>&c,int nu=40,int seg=4){revolve(fillet(c,false,seg),nu);}
    void sphere(double r,int nu=36,int nv=20){
        Line l;for(int j=0;j<=nv;j++){double a=(j/double(nv)-.5)*tau/2;l.push_back({r*std::cos(a),r*std::sin(a),std::cos(a)+1e-9,std::sin(a)});}revolve(l,nu);}
    // Extrude an outline (star shaped around c) along Z, bevelled edges, centred on z=0.
    void slab(const Line&o,double depth,double bevel,double cx=0,double cy=0,int seg=3){
        double h=depth/2;struct R{double in,z,nz,nr;};std::vector<R> r;
        r.push_back({-1,-h,-1,0});
        for(int k=0;k<=seg;k++){double a=tau/4*k/seg;r.push_back({bevel*(1-std::sin(a)),-h+bevel*(1-std::cos(a)),-std::cos(a),std::sin(a)});}
        for(int k=0;k<=seg;k++){double a=tau/4*k/seg;r.push_back({bevel*(1-std::cos(a)),h-bevel*(1-std::sin(a)),std::sin(a),std::cos(a)});}
        r.push_back({-1,h,1,0});
        grid(o.size(),r.size(),[&](int i,int j){const P2&q=o[i];const R&s=r[j];
            if(s.in<0)return PN{{cx,cy,s.z},{0,0,s.nz}};
            return PN{{q.x-q.nx*s.in,q.y-q.ny*s.in,s.z},{q.nx*s.nr,q.ny*s.nr,s.nz}};});}
    static Line rect(double w,double h,double r,int seg=5){w/=2;h/=2;return fillet({{-w,-h,r},{w,-h,r},{w,h,r},{-w,h,r}},true,seg);}
    static Line circle(double r,int n=40){Line l;for(int i=0;i<=n;i++){double a=tau*i/n;l.push_back({r*std::cos(a),r*std::sin(a),std::cos(a),std::sin(a)});}return l;}
    void plate(double w,double h,double d,double r,double bevel){slab(rect(w,h,r),d,bevel);}
    void rbox(double w,double h,double d,double r,int k=3){
        double H[3]={w/2-r,h/2-r,d/2-r};
        for(int ax=0;ax<3;ax++)for(int sg=-1;sg<=1;sg+=2){
            int a=(ax+1)%3,b=(ax+2)%3,n=2*(k+1);
            auto co=[&](int i,double&c,double&t,double e){if(i<=k){c=-e;t=std::tan(-tau/8*(1-i/double(k)));}else{c=e;t=std::tan(tau/8*((i-k-1)/double(k)));}};
            grid(n,n,[&](int i,int j){double c[3],q[3];co(i,c[a],q[a],H[a]);co(j,c[b],q[b],H[b]);c[ax]=sg*H[ax];q[ax]=sg;
                V N=V{q[0],q[1],q[2]}.unit();return PN{V{c[0],c[1],c[2]}+N*r,N};});
        }}
    template<class F>void tube(F path,double r,int n=32,int m=12,bool caps=true){
        auto T=[&](double t){return (path(std::min(1.,t+1e-4))-path(std::max(0.,t-1e-4))).unit();};
        V up{.13,.3,.94};up=up.unit();int e=caps?3:0;
        grid(m+1,n+1+2*e,[&](int i,int j){double t=std::clamp((j-e)/double(n),0.,1.),q=0;
            if(j<e)q=-tau/4*(1-j/double(e));if(j>n+e)q=tau/4*(j-n-e)/double(e);
            V d=T(t),b=d.cross(up).unit(),c=b.cross(d);double a=tau*i/m;
            V N=(b*std::cos(a)+c*std::sin(a))*std::cos(q)+d*std::sin(q);return PN{path(t)+N*r,N};});}
    // Receives shadow only. metal=-1 marks it for both renderers.
    void floor(std::string id,double w,double d,int n=44){
        part(id,0x04231c,1,-1);
        grid(n+1,n+1,[&](int i,int j){return PN{{w*(i/double(n)-.5),0,d*(j/double(n)-.5)},{0,1,0}};});}
};
// ---- ambient occlusion ----
struct Tri{V a,e,g,c,lo,hi;};
struct Bvh{
    struct Node{V lo,hi;int l,r,s,n;};std::vector<Node> t;std::vector<Tri> q;
    static V mn(V a,V b){return{std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}
    static V mx(V a,V b){return{std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
    int build(int s,int n){
        V lo{1e9,1e9,1e9},hi{-1e9,-1e9,-1e9};for(int i=s;i<s+n;i++){lo=mn(lo,q[i].lo);hi=mx(hi,q[i].hi);}
        int id=t.size();t.push_back({lo,hi,-1,-1,s,n});if(n<=4)return id;
        V d=hi-lo;int ax=d.x>d.y&&d.x>d.z?0:d.y>d.z?1:2;auto key=[&](const Tri&k){return ax==0?k.c.x:ax==1?k.c.y:k.c.z;};
        std::nth_element(q.begin()+s,q.begin()+s+n/2,q.begin()+s+n,[&](const Tri&a,const Tri&b){return key(a)<key(b);});
        int l=build(s,n/2),r=build(s+n/2,n-n/2);t[id].l=l;t[id].r=r;t[id].n=0;return id;}
    double hit(V o,V d,double far)const{
        double best=far;int st[64],k=0;st[k++]=0;V i{1/(d.x+1e-12),1/(d.y+1e-12),1/(d.z+1e-12)};
        while(k){const Node&n=t[st[--k]];
            double x0=(n.lo.x-o.x)*i.x,x1=(n.hi.x-o.x)*i.x,y0=(n.lo.y-o.y)*i.y,y1=(n.hi.y-o.y)*i.y,z0=(n.lo.z-o.z)*i.z,z1=(n.hi.z-o.z)*i.z;
            double a=std::max({std::min(x0,x1),std::min(y0,y1),std::min(z0,z1),0.}),b=std::min({std::max(x0,x1),std::max(y0,y1),std::max(z0,z1),best});
            if(a>b)continue;
            if(n.l>=0){st[k++]=n.l;st[k++]=n.r;continue;}
            for(int j=n.s;j<n.s+n.n;j++){const Tri&u=q[j];V p=d.cross(u.g);double det=u.e.dot(p);if(std::fabs(det)<1e-14)continue;
                V s=o-u.a;double w=s.dot(p)/det;if(w<0||w>1)continue;V r=s.cross(u.e);double v=d.dot(r)/det;if(v<0||w+v>1)continue;
                double h=u.g.dot(r)/det;if(h>1e-6&&h<best)best=h;}
        }return best;}
};
inline std::string group(const std::string&s){return s.substr(0,s.find('_'));}
inline void bake(std::vector<Mesh>&parts,int rays=72,double reach=.75){
    std::atomic<size_t> next{0};std::vector<std::thread> pool;
    auto work=[&]{for(size_t at;(at=next++)<parts.size();){Mesh&m=parts[at];
        Bvh b;for(auto&o:parts){if(group(o.id)!=group(m.id)||(o.metal<0&&m.metal<0))continue;
            if(o.moving&&&o!=&m)continue;
            for(size_t j=0;j<o.idx.size();j+=3){V p=o.p[o.idx[j]],q=o.p[o.idx[j+1]],r=o.p[o.idx[j+2]];
                b.q.push_back({p,q-p,r-p,(p+q+r)*(1/3.),Bvh::mn(p,Bvh::mn(q,r)),Bvh::mx(p,Bvh::mx(q,r))});}}
        m.ao.assign(m.p.size(),1);if(b.q.empty())continue;b.build(0,b.q.size());
        double far=m.metal<0?1.1:reach;
        for(size_t i=0;i<m.p.size();i++){V n=m.n[i],t=(std::fabs(n.y)<.9?V{0,1,0}:V{1,0,0}).cross(n).unit(),s=n.cross(t);double sum=0;
            for(int k=0;k<rays;k++){double u=(k+.5)/rays,a=k*2.399963,r=std::sqrt(u);
                V d=t*(r*std::cos(a))+s*(r*std::sin(a))+n*std::sqrt(1-u);
                double h=b.hit(m.p[i]+n*.004,d,far)/far;sum+=std::pow(h,.6);}
            m.ao[i]=sum/rays;}
    }};
    int n=std::max(1u,std::thread::hardware_concurrency());for(int i=0;i<n;i++)pool.emplace_back(work);for(auto&t:pool)t.join();}
inline void vec(V p){printf("%.6g,%.6g,%.6g",p.x,p.y,p.z);}
#endif
}
#ifndef SAQL_RENDERER
void product(saql::Scene&);
int main(){
    using namespace saql;Scene s;product(s);bake(s.parts);bool c=false;
    printf("{\"version\":1,\"parts\":[");
    for(auto&m:s.parts){
        printf("%s{\"id\":\"%s\",\"color\":%u,\"rough\":%.4g,\"metal\":%.4g,\"pivot\":[",c?",":"",m.id.c_str(),m.color,m.rough,m.metal);c=true;
        vec(m.pivot);printf("],\"travel\":[");vec(m.travel);printf("],\"axis\":[");vec(m.axis);printf("],\"angle\":%.6g,\"vertices\":[",m.angle);
        for(size_t i=0;i<m.p.size();i++){if(i)putchar(',');vec(m.p[i]);putchar(',');vec(m.n[i]);}
        printf("],\"ao\":[");for(size_t i=0;i<m.ao.size();i++)printf("%s%.3g",i?",":"",m.ao[i]);
        printf("],\"indices\":[");for(size_t i=0;i<m.idx.size();i++)printf("%s%d",i?",":"",m.idx[i]);printf("]}");
    }
    puts("]}");return s.parts.empty();
}
#endif
