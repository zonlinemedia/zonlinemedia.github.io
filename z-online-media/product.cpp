// Z Online Media: the page logo as a solid letter on a turntable of screens, plus four props.
// All geometry is procedural. The only bitmaps are frames of the client's own videos, shown on the screens.
#include "engine/saql.hpp"
using namespace saql;
const unsigned Y=0xFFC21A,YD=0xE3A200,I=0x15181D,W=0xFFFFFF,G=0x3A3F47;

double area(const std::vector<V>&p){double a=0;for(size_t i=0;i<p.size();i++){V q=p[i],r=p[(i+1)%p.size()];a+=q.x*r.y-r.x*q.y;}return a/2;}
// Extrude any simple counter-clockwise outline along Z with a rounded bevel; caps are ear clipped.
void prism(Scene&s,const Line&o,double depth,double bevel,int seg=3){
    double h=depth/2;int n=o.size()-1;struct R{double in,z,nz,nr;};std::vector<R> r;
    for(int k=0;k<=seg;k++){double a=tau/4*k/seg;r.push_back({bevel*(1-sin(a)),-h+bevel*(1-cos(a)),-cos(a),sin(a)});}
    for(int k=0;k<=seg;k++){double a=tau/4*k/seg;r.push_back({bevel*(1-cos(a)),h-bevel*(1-sin(a)),sin(a),cos(a)});}
    s.grid(n+1,r.size(),[&](int i,int j){const P2&q=o[i];const R&t=r[j];return Scene::PN{{q.x-q.nx*t.in,q.y-q.ny*t.in,t.z},{q.nx*t.nr,q.ny*t.nr,t.nz}};});
    std::vector<V> p;for(int i=0;i<n;i++)p.push_back({o[i].x-o[i].nx*bevel,o[i].y-o[i].ny*bevel,0});
    std::vector<int> l;for(int i=0;i<n;i++){V q=p[i],e=p[(i+n-1)%n];if((q-e).dot(q-e)>1e-12)l.push_back(i);}
    std::vector<int> t;auto cr=[&](int a,int b,int c){return (p[b].x-p[a].x)*(p[c].y-p[a].y)-(p[b].y-p[a].y)*(p[c].x-p[a].x);};
    while(l.size()>2){size_t m=l.size(),best=m;double q=-1;
        for(size_t i=0;i<m;i++){int a=l[(i+m-1)%m],b=l[i],c=l[(i+1)%m];double k=cr(a,b,c);if(k<=1e-13)continue;bool in=false;
            for(int x:l)if(x!=a&&x!=b&&x!=c&&cr(a,b,x)>=0&&cr(b,c,x)>=0&&cr(c,a,x)>=0){in=true;break;}
            if(in)continue;double L=std::max({(p[a]-p[b]).dot(p[a]-p[b]),(p[c]-p[b]).dot(p[c]-p[b]),(p[a]-p[c]).dot(p[a]-p[c])});if(k/L>q){q=k/L;best=i;}}
        if(best==m){size_t z=0;double v=1e9;for(size_t i=0;i<m;i++){double k=std::fabs(cr(l[(i+m-1)%m],l[i],l[(i+1)%m]));if(k<v){v=k;z=i;}}l.erase(l.begin()+z);continue;}
        for(int x:{l[(best+m-1)%m],l[best],l[(best+1)%m]})t.push_back(x);l.erase(l.begin()+best);}
    Mesh&m=s.parts.back();
    for(int g=-1;g<=1;g+=2){int b=m.p.size();for(V q:p){m.p.push_back(s.f.pt({q.x,q.y,g*h}));m.n.push_back(s.f.dir({0,0,(double)g}));}for(int x:t)m.idx.push_back(b+x);}
}
// Logo outline in the pixels of the page picture (3x crop), converted to scene units.
const double K=1.62/753;
struct Pen{std::vector<C2> c;
    static V u(double x,double y){return {(x-576)*K,(501-y)*K,0};}
    void to(double x,double y,double r=.016){V p=u(x,y);c.push_back({p.x,p.y,r});}
    void curve(double ax,double ay,double bx,double by,double cx,double cy){for(int i=1;i<14;i++){double t=i/14.,q=1-t;to(q*q*ax+2*q*t*bx+t*t*cx,q*q*ay+2*q*t*by+t*t*cy,1);}}
    Line done(){std::reverse(c.begin(),c.end());return fillet(c,true,3);}};
void logo(Scene&s){
    Frame k=s.f;s.f=k.move({0,1.84,0});
    Pen o;o.to(232,125);o.to(1090,125);o.to(484,738,.01);o.curve(484,738,850,742,1040,660);o.to(1040,660);o.to(982,878);o.to(62,878);o.to(656,286,.01);o.curve(656,286,370,278,190,358);o.to(190,358);
    s.part("z_rim",W,.3);prism(s,o.done(),.3,.016);
    Pen f;f.to(252,150,.01);f.to(1032,150,.01);f.to(426,762,.008);f.curve(426,762,780,768,1000,706);f.to(1000,706,.01);f.to(962,853,.01);f.to(118,853,.01);f.to(714,264,.008);f.curve(714,264,412,254,222,314);f.to(222,314,.01);
    s.part("z_face",I,.26);prism(s,f.done(),.37,.01);
    s.f=k.move({(1173-576)*K,1.84+(501-129)*K,0});s.part("z_dot",W,.25).moving();s.sphere(58*K*1.05,40,24);
    s.f=k;
    s.part("z_post",I,.35);s.lathe({{0,.16,0},{.52,.16,.02},{.52,.27,.03},{.2,.33,.12},{.13,.6,.1},{.13,1.05,0},{0,1.05,0}},56,6);
}
void table(Scene&s){
    s.part("t_base",I,.4);s.lathe({{0,.0,0},{1.93,.0,.02},{1.93,.07,.02},{0,.07,0}},120);
    s.part("t_top",W,.42);s.lathe({{0,.05,0},{2.02,.05,.02},{2.02,.16,.035},{0,.16,0}},120,5);
    s.part("t_ring",Y,.45);s.lathe({{1.08,.15,0},{1.08,.166,.004},{1.16,.166,.004},{1.16,.15,0}},120,2);
    s.part("t_dots",I,.4);Frame k=s.f;
    for(int i=0;i<40;i++){double a=tau*i/40;s.f=k.move({1.91*cos(a),.163,1.91*sin(a)});double r=i%5?.018:.034;s.lathe({{0,0,0},{r,0,0},{r,.006,.002},{0,.006,0}},14,1);}
    s.f=k;
    s.floor("t_floor",7.6,7.6,60);
}
void screen(Scene&s){           // one two sided display, foot at y=0, cloned around the table
    s.part("p_foot",I,.4);{Frame k=s.f;s.f=k.move({0,.03,0});s.rbox(.42,.06,.2,.024);s.f=k;}
    Frame k=s.f;s.f=k.move({0,.045+.56,0});
    s.part("p_body",I,.28);s.plate(.64,1.12,.07,.07,.018);
    s.part("p_edge",G,.3,.6);s.f=k.move({.322,.76,0});s.rbox(.012,.15,.026,.005);
    s.f=k.move({0,.045+.56,.0352});s.part("p_front",0,.2);s.plate(.594,1.056,.003,.05,.001);
    s.f=k.move({0,.045+.56,-.0352});s.part("p_back",0,.2);s.plate(.594,1.056,.003,.05,.001);
    s.f=k;
}
void clap(Scene&s){
    Frame k=s.f;s.f=k.move({0,-.22,0});
    s.part("clap_board",I,.4);s.plate(1.5,1.0,.1,.05,.02);
    s.part("clap_card",W,.6);s.f=k.move({0,-.24,.053});s.plate(1.36,.82,.01,.03,.003);
    s.part("clap_line",0xD9DBDF,.6);
    for(int i=0;i<2;i++){s.f=k.move({0,-.14-.2*i,.06});s.plate(1.2,.012,.004,.004,.001);}
    for(int i=0;i<2;i++){s.f=k.move({i?.22:-.22,-.02,.06});s.plate(.012,.23,.004,.004,.001);}
    s.part("clap_play",Y,.35);s.f=k.move({0,-.44,.07});s.plate(.3,.15,.03,.07,.01);
    auto arm=[&](std::string n,Frame f){s.f=f;s.part(n,W,.4);s.plate(1.5,.2,.1,.03,.015);s.part(n+"s",I,.4);
        for(int i=0;i<4;i++){double x=-.6+.36*i;s.f=f.move({x,0,0});prism(s,fillet({{-.13,-.1,.004},{.03,-.1,.004},{.13,.1,.004},{-.03,.1,.004}},true,2),.106,.003);}};
    arm("clap_low",k.move({0,.37,0}));
    arm("clap_up",k.move({-.72,.46,0}).turn({0,0,1},.36).move({.72,.1,0}));
    s.f=k.move({-.69,.45,0});s.part("clap_pin",Y,.3);s.slab(Scene::circle(.05,28),.16,.012);s.f=k;
}
void mic(Scene&s){
    Frame k=s.f;s.f=k.turn({0,0,1},-.22);Frame m=s.f;
    s.f=m.move({0,.42,0});s.part("mic_core",I,.5);s.lathe({{0,-.42,0},{.36,-.42,.2},{.36,.42,.35},{0,.42,0}},48,8);
    s.part("mic_ribs",W,.25,.0);
    for(int i=0;i<7;i++){double y=-.3+.1*i,r=.385;if(i>4)r=i==5?.345:.25;Line l;for(int j=0;j<=10;j++){double a=tau*j/10;l.push_back({r+.024*cos(a),y+.024*sin(a),cos(a),sin(a)});}s.revolve(l,56);}
    s.part("mic_bars",W,.25);for(int i=0;i<4;i++){s.f=m.move({0,.42,0}).turn({0,1,0},tau*i/4+.4);s.tube([](double t){double y=-.36+.74*t,x=.388-(y>.12?(y-.12)*(y-.12)*2.6:0);return V{0,y,x};},.022,20,10);}
    s.f=m;s.part("mic_belt",Y,.3);s.lathe({{.3,.28,0},{.415,.28,.02},{.415,.40,.02},{.3,.40,0}},56,4);
    s.part("mic_neck",I,.35);s.lathe({{0,-.32,0},{.13,-.32,.03},{.15,-.08,.04},{.32,.02,.06},{.3,.06,0},{0,.06,0}},48,5);
    s.f=k.move({-.075,-.9,0});s.part("mic_stem",W,.25);s.lathe({{0,0,0},{.05,0,0},{.05,.66,.01},{0,.66,0}},28);
    s.part("mic_foot",Y,.35);s.lathe({{0,-.06,0},{.46,-.06,.02},{.46,.0,.03},{.12,.06,.05},{0,.06,0}},56,5);s.f=k;
}
void speaker(Scene&s){
    Frame k=s.f;
    s.part("spk_box",Y,.4);s.rbox(1.06,1.62,.8,.09,4);
    s.f=k.move({0,0,.4});s.part("spk_panel",I,.5);s.plate(.92,1.48,.02,.06,.008);
    auto cone=[&](std::string n,double y,double r){s.f=k.move({0,y,.41}).turn({1,0,0},tau/4);
        s.part(n+"r",W,.3);s.lathe({{r*.8,0,0},{r,0,.01},{r,.05,.02},{r*.86,.05,.012},{r*.8,.0,0}},56,4);
        s.part(n+"c",G,.55);s.lathe({{0,.0,0},{r*.3,.0,.02},{r*.82,.035,.02},{r*.84,.02,0}},56,4);
        s.part(n+"d",Y,.3);Line l;for(int j=0;j<=10;j++){double a=tau/4*j/10;l.push_back({r*.3*cos(a),.004+r*.17*sin(a),cos(a)+1e-9,sin(a)*1.6});}for(auto&q:l){double d=hypot(q.nx,q.ny);q.nx/=d;q.ny/=d;}s.revolve(l,40);};
    cone("spk_a",-.27,.38);cone("spk_b",.43,.2);
    s.f=k;for(int i=-1;i<=1;i+=2){s.f=k.move({i*.36,-.86,0});s.part(i<0?"spk_f1":"spk_f2",I,.4);s.rbox(.16,.12,.6,.03);}s.f=k;
}
void vertical(Scene&s){
    Frame k=s.f.turn({0,0,1},.1);s.f=k;
    s.part("ph_body",I,.28);s.plate(.98,1.84,.12,.15,.03);
    s.f=k.move({0,0,.062});s.part("ph_scr",Y,.45);s.plate(.88,1.74,.01,.11,.003);
    s.f=k.move({0,.06,.09});s.part("ph_disc",W,.3);s.slab(Scene::circle(.27,48),.06,.02);
    s.f=k.move({.02,.06,.13});s.part("ph_tri",I,.35);s.slab(fillet({{-.085,-.13,.02},{.13,0,.02},{-.085,.13,.02}},true,4),.03,.008);
    s.part("ph_bar",W,.5);s.f=k.move({0,-.72,.072});s.plate(.7,.035,.01,.017,.003);
    s.part("ph_now",I,.5);s.f=k.move({-.2,-.72,.08});s.plate(.3,.035,.012,.017,.003);
    s.f=k.move({0,.78,.072});s.part("ph_cam",I,.3);s.plate(.24,.06,.012,.03,.003);
    s.f=k.move({.5,.3,0});s.part("ph_btn",G,.3);s.rbox(.03,.26,.05,.012);s.f=s.f;
}
void product(Scene&s){logo(s);table(s);screen(s);clap(s);mic(s);Frame z=s.f;speaker(s);s.f=Frame{};vertical(s);}
