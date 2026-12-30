/* 首屏那一圈里的几件立体物件,共用一个 WebGL2 画布:每一件都是「距离场 + 光线步进」现算出来的,不是贴图。
   形体(S):0 一团流动的玻璃 · 1 两只扣在一起的环 · 2 一块没有平面的「方」(超椭球) · 3 三根胶囊交叉的「十字」 · 4 Hello Chat 的三个小家伙 + 气泡 · 5 用户的 IP 小人
   材质(MAT):0 玻璃(两次折射 + 色散) · 1 镀铬 · 2 珠光薄膜(颜色跟着视角变) · 3 哑光黏土(软阴影 + 环境遮蔽) · 4 玩具(每个部位自己的颜色 + 表面颗粒) · 5 漆面(IP 小人:黑衣红靴)
   (0 和 2 现在没有物件在用 —— 那团玻璃和珠光体 2026-12-25 被用户删了,着色器留着)
   画好以后拷到每一件自己的 2D 画布上 —— 浏览器对 WebGL 画布的个数有上限,一件一个会不够用。 */

const VERT = `#version 300 es
in vec2 a; out vec2 v;
void main(){ v = a; gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec2 R;                 /* 这一件的像素尺寸 */
uniform mat3 M;                 /* 物体 → 世界 的旋转 */
uniform int S, MAT;
uniform float T, D, Q;          /* 时间;是不是暗场;被鼠标碰着的程度 0 ~ 1 */
uniform vec3 BG, TINT;
uniform vec2 P;                 /* 鼠标在这一件里的位置 -1 ~ 1(y 向上) */
uniform sampler2D TX;           /* 气泡上的那行字 */

float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float torus(vec3 p, float R0, float r){ return length(vec2(length(p.xy) - R0, p.z)) - r; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }

/* —— Hello Chat 的三个小家伙 + 一只对话气泡(S == 4)。照着「AI 语音聊天产品设计」里那张拟人化插图建的:
      黄的是一颗球,橙的是一朵六瓣的花,紫的是一弯月牙,蓝的是一只扁扁的气泡。平时各自轻轻浮动;被碰着的时候蹦起来 —— */
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }       /* 顺时针转 a */
vec3 C1(){ return vec3(-.33, -.28 + .012 * sin(T * 1.6) + .04 * Q * abs(sin(T * 5.2)), 0.); }
vec3 C2(){ return vec3(.38, .25 + .014 * sin(T * 1.9 + 1.) + .035 * Q * abs(sin(T * 5.2 + 1.3)), -.06); }
vec3 C3(){ return vec3(-.135, .79 + .012 * sin(T * 1.4 + 2.) + .03 * Q * abs(sin(T * 5.2 + 2.4)), -.2); }   /* 月牙那段弧的圆心 */
vec3 C4(){ return vec3(.4, -.3 + .01 * sin(T * 2.3 + 2.), .3); }
float dYel(vec3 p){ return length(p - C1()) - .44; }
float dOra(vec3 p){
  /* 六瓣花:中间一颗球,外面一圈六颗小球,融在一起再压扁。六瓣只算一瓣 —— 把角度折回到一个 60° 的扇区里 */
  vec3 q = p - C2(); q.z *= 1.4;
  float a = mod(atan(q.y, q.x) + .2618, 1.0472) - .5236, r = length(q.xy);
  float d = smin(length(vec3(r * cos(a) - .205, r * sin(a), q.z)) - .128, length(q) - .215, .1);
  return d * .72;
}
vec3 pur(vec3 p){ vec3 q = p - C3(); q.xy = rot(.35) * q.xy; q.y = -q.y; return q; }    /* 月牙自己的坐标:开口朝上,右边翘高一点 */
float dPur(vec3 p){
  vec3 q = pur(p); q.x = abs(q.x);
  const float ap = 1., ra = .31;
  vec2 sc = vec2(sin(ap), cos(ap));
  float k = (sc.y * q.x > sc.x * q.y) ? dot(q.xy, sc) : length(q.xy);
  float th = clamp(atan(q.x, q.y) / ap, 0., 1.);
  return (sqrt(max(dot(q, q) + ra * ra - 2. * ra * k, 0.)) - mix(.09, .048, th * th)) * .9;      /* 中间粗,两头细 */
}
vec3 bub(vec3 p){ vec3 q = p - C4(); q.xy = rot(-.06) * q.xy; return q; }
float dBub(vec3 p){
  vec3 q = bub(p);
  float d2 = length(max(abs(q.xy) - vec2(.24, 0.), 0.)) - .13;                   /* 正面看是一颗胶囊 */
  vec2 w = vec2(d2 + .05, abs(q.z) - .075 + .05);
  float d = min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .05;                   /* 往前后挤出一点厚度,棱是圆的 */
  return smin(d, cap(q, vec3(-.27, -.07, 0.), vec3(-.37, -.2, 0.), .032), .05);  /* 左下角的小尾巴 */
}

/* —— 用户自己做过的 IP 小人(S == 5)。照他的三视图 / 效果图建的(iCloud「3D - spline / IP人物」):
      一颗很大的圆身子,上面顶一个很小的头和一个发髻;两条长胳膊从肩上搭下来,两条腿,一双胖靴子。黑衣服、红靴子。
      平时自己原地走路(2026-12-25 用户:默认是自己走路)—— 两条腿一前一后地摆,摆到前面的那只抬起来、膝盖往前顶,胳膊反着摆,身子一步一颠;
      转身是整个人绕着自己转,在 pieces.ts 里给(yaw)。被碰着的时候(Q → 1)停下来站好,举起一只手挥(效果图里第三个姿势) —— */
float dot2(vec3 a){ return dot(a, a); }
/* 到一段二次贝塞尔曲线的距离(Inigo Quilez 的解析解),连同最近点在曲线上的位置 t:胳膊是一条弧,不是两截直棍;肩上粗、袖口细 */
vec2 bez(vec3 pos, vec3 A, vec3 B, vec3 C){
  vec3 a = B - A, b = A - 2. * B + C, c = a * 2., d = A - pos;
  float kk = 1. / dot(b, b), kx = kk * dot(a, b), ky = kk * (2. * dot(a, a) + dot(d, b)) / 3., kz = kk * dot(d, a);
  float pp = ky - kx * kx, p3 = pp * pp * pp, q = kx * (2. * kx * kx - 3. * ky) + kz, h = q * q + 4. * p3;
  if (h >= 0.) {
    h = sqrt(h);
    vec2 x = (vec2(h, -h) - q) / 2., uv = sign(x) * pow(abs(x), vec2(1. / 3.));
    float t = clamp(uv.x + uv.y - kx, 0., 1.);
    return vec2(sqrt(dot2(d + (c + b * t) * t)), t);
  }
  float z = sqrt(-pp), w = acos(q / (pp * z * 2.)) / 3., m = cos(w), n = sin(w) * 1.732050808;
  vec3 t = clamp(vec3(m + m, -n - m, n - m) * z - kx, 0., 1.);
  float d1 = dot2(d + (c + b * t.x) * t.x), d2 = dot2(d + (c + b * t.y) * t.y);
  return d1 < d2 ? vec2(sqrt(d1), t.x) : vec2(sqrt(d2), t.y);
}
const float FS = .88;                                             /* 整个人缩一点,举手的时候不出画 */
float WK(){ return T * 5.2 + 1.1; }                               /* 走路走到哪一拍了(加的那一点:不动的时候也停在迈开腿的姿势上) */
float WA(){ return 1. - Q; }                                      /* 走路的幅度:被碰着就停下来 */
vec3 fq(vec3 p){ return (p - vec3(0., -.03 + .014 * WA() * cos(2. * WK()) + .05 * Q * abs(sin(T * 4.4)), 0.)) / FS; }
const vec3 HEAD = vec3(0., .72, .03), BUN = vec3(0., .838, -.005), BODY = vec3(0., .3, 0.);
const vec3 SHL = vec3(.2, .56, 0.), ELL = vec3(.61, .62, 0.);     /* 肩、肘(贝塞尔的控制点);另一边是 x 取反 */
/* 两只手腕的位置:走路的时候前后摆(和同一侧的腿反着);左手(画面右边)一直垂着,右手(画面左边)被碰着的时候举起来,左右挥 */
vec3 wrL(){ float w = sin(WK()) * WA(); return vec3(.535, -.07 + .03 * abs(w), .04 - .21 * w); }
vec3 elL(){ return ELL + vec3(0., 0., -.07 * sin(WK()) * WA()); }
vec3 elR(){ return mix(ELL * vec3(-1., 1., 1.) + vec3(0., 0., .07 * sin(WK()) * WA()), vec3(-.8, .4, 0.), Q); }
vec3 wrR(){ float w = sin(WK()) * WA(); return mix(vec3(-.535, -.07 + .03 * abs(w), .04 + .21 * w), vec3(-.69 + .07 * sin(T * 7.), .82, .05), Q); }
float dArm(vec3 q){
  vec2 l = bez(q, SHL, elL(), wrL()), r = bez(q, SHL * vec3(-1., 1., 1.), elR(), wrR());
  return min(l.x - mix(.112, .068, l.y), r.x - mix(.112, .068, r.y));
}
/* 手:从袖口里伸出来的一小截,顺着胳膊最后那一段的方向 */
float dHand(vec3 q){
  vec3 a = wrL(), b = wrR(), da = normalize(a - elL()), db = normalize(b - elR());
  return min(cap(q, a + da * .055, a + da * .105, .053), cap(q, b + db * .055, b + db * .105, .053));
}
/* 腿:胯 → 膝 → 脚踝两截。s = +1 是左腿(画面右边),-1 是右腿,两条差半拍 */
float lw(float s){ return WK() + (s > 0. ? 0. : 3.14159); }
vec3 ankle(float s){ float w = lw(s), a = WA(); return vec3(s * .125, -.68 + .11 * a * max(cos(w), 0.), .25 * a * sin(w)); }
vec3 knee(float s){ float w = lw(s), a = WA(); return vec3(s * .125, -.3 + .04 * a * max(cos(w), 0.), .11 * a * sin(w) + (.02 + .11 * max(cos(w), 0.)) * a); }
float dLeg(vec3 q, float s){ vec3 k = knee(s); return smin(cap(q, vec3(s * .125, .04, 0.), k, .066), cap(q, k, ankle(s), .066), .03); }
float dBoot1(vec3 q, float s){
  vec3 b = q - ankle(s) - vec3(s * .025, -.085, .05);
  b.yz = rot(-.42 * WA() * sin(lw(s) + .5)) * b.yz;              /* 迈出去的时候脚尖翘起来,蹬在后面的时候脚跟抬起来 */
  return length(max(abs(b) - vec3(.036, .018, .074), 0.)) - .088; /* 胖靴子:圆角比直边还大 */
}
float dBoot(vec3 q){ return min(dBoot1(q, 1.), dBoot1(q, -1.)); }
float dHead(vec3 q){ return min(length(q - HEAD) - .09, length(q - BUN) - .04); }
float dSuit(vec3 q){
  float d = length(q - BODY) - .36;
  d = smin(d, dArm(q), .03);
  return smin(d, min(dLeg(q, 1.), dLeg(q, -1.)), .02);
}
float dFig(vec3 p){ vec3 q = fq(p); return min(min(dSuit(q), dHead(q)), min(dBoot(q), dHand(q))) * FS; }

float map(vec3 p){
  if (S == 0) {
    /* 四颗球融成一团,各自慢慢游 —— 碰它的时候游得开一点 */
    float t = T * .55, w = .05 + .05 * Q;
    float d = length(p - vec3(-.3 + w * sin(t), .24 + w * cos(t * .8), 0.)) - .41;
    d = smin(d, length(p - vec3(.33 + w * cos(t * 1.1), .1 + w * 1.4 * sin(t * 1.3 + 1.), .05)) - .35, .34);
    d = smin(d, length(p - vec3(-.02, -.36 + w * sin(t * .9 + 2.), -.03)) - .39, .34);
    d = smin(d, length(p - vec3(.47 + w * sin(t * .7 + 4.), -.42, .02)) - .19, .3);
    return d;
  }
  if (S == 1) {
    float d1 = torus(p - vec3(-.27, 0., 0.), .43, .125);
    vec3 q = p - vec3(.27, 0., 0.);
    return min(d1, torus(q.xzy, .43, .125));
  }
  if (S == 2) { vec3 q = p * p; q *= q; return pow(q.x + q.y + q.z, .25) - .62; }      /* 「超椭球」:每个面都是鼓的、没有一处是平的 —— 珠光才有地方流 */
  if (S == 4) return min(min(dYel(p), dOra(p)), min(dPur(p), dBub(p)));
  if (S == 5) return dFig(p);
  float d = cap(p, vec3(-.62, 0., 0.), vec3(.62, 0., 0.), .2);
  d = smin(d, cap(p, vec3(0., -.62, 0.), vec3(0., .62, 0.), .2), .1);
  return smin(d, cap(p, vec3(0., 0., -.62), vec3(0., 0., .62), .2), .1);
}
vec3 nrm(vec3 p){
  const vec2 e = vec2(.0012, -.0012);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

/* —— 影棚 —— 方向 d 是世界坐标(x 右,y 上,z 朝镜头)。一块灯箱:中心方向 c,半宽半高 w,边的柔和度 s */
float box(vec3 d, vec3 c, vec2 w, float s, out vec2 q){
  c = normalize(c);
  float z = dot(d, c);
  vec3 r = normalize(cross(vec3(0., 1., 0.), c)), u = cross(c, r);
  q = vec2(dot(d, r), dot(d, u)) / max(z, 1e-3);
  vec2 e = abs(q) - w;
  float dd = length(max(e, 0.)) + min(max(e.x, e.y), 0.);
  return z > 0. ? 1. - smoothstep(-s, s, dd) : 0.;
}
vec3 env(vec3 d, float refl){
  vec2 q, qk;
  /* 两块色片(在物体后面两侧,主要从折射和掠射里看到):左蓝紫,右橙粉 */
  float g1 = box(d, vec3(-.78, .12, -.6), vec2(.95, 1.2), .5, q);
  vec3 c1 = mix(vec3(.12, .32, 1.), vec3(.55, .28, 1.), smoothstep(-.8, .9, q.y));
  float g2 = box(d, vec3(.8, -.18, -.56), vec2(.85, 1.1), .5, q);
  vec3 c2 = mix(vec3(1., .22, .5), vec3(1., .46, .1), smoothstep(-.9, .8, q.y));
  float key = box(d, vec3(-.5, .62, .6), vec2(.5, .34), .16, qk);
  key *= 1. - .3 * dot(qk, qk);                                    /* 灯箱中间亮,往边上暗下去 */
  float strip = box(d, vec3(.88, .2, .44), vec2(.075, .85), .07, q);
  float top = box(d, vec3(.05, .86, -.5), vec2(1.3, .13), .12, q);
  float low = box(d, vec3(.15, -.9, .42), vec2(.9, .2), .3, q);
  vec3 c;
  if (D > .5) {
    /* 暗场:黑底,亮的灯箱 —— 玻璃的边是亮的 */
    c = BG + vec3(.012, .014, .02) * (1. + d.y);
    c += (c1 * g1 + c2 * g2) * .95;
    c += vec3(1., .97, .93) * key * 2.6 + vec3(.86, .93, 1.) * strip * 2.2 + vec3(1.) * top * 1.5 + vec3(.9, .85, 1.) * low * .3;
    /* 天和地:一大片很柔的顶光、地面一点暖的反光 —— 反射里要有连续的明暗,金属才像金属 */
    c += vec3(.42, .47, .6) * smoothstep(-.05, 1., d.y) * mix(.18, 1.05, refl);
    /* 正后方一片很暗的背景光:透过球心看过去不是一个纯黑的「瞳孔」 */
    c += mix(vec3(.2, .26, .78), vec3(.82, .3, .42), smoothstep(-.45, .45, d.x)) * .27 * (1. - refl) * smoothstep(.12, -.72, d.z);   /* 整个后半边一层很淡的底色,把两块色片接上:转起来球里不会转出一圈黑环 */
    c += vec3(.32, .23, .2) * .24 * smoothstep(-.25, -1., d.y) * refl;
    c += vec3(.5, .56, .72) * .12 * smoothstep(-.2, 1., d.z) * smoothstep(-.6, .9, d.y);
  } else {
    /* 亮场:整个影棚是亮的(就是页面的底色),靠黑旗压出暗边;反射里的地面是暗的(一条地平线) */
    c = BG;
    c = mix(c, c1, g1 * .9); c = mix(c, c2, g2 * .9);
    float f1 = box(d, vec3(.9, .05, .38), vec2(.13, 1.2), .05, q), f2 = box(d, vec3(-.92, -.1, .3), vec2(.1, 1.2), .05, q), f3 = box(d, vec3(0., -.93, .3), vec2(1.1, .09), .05, q);
    c *= 1. - .93 * (1. - .8 * refl) * max(f1, max(f2, f3 * .8));               /* 黑旗主要给玻璃的折射用;反射里只留一点,不然金属上是一道道黑线 */
    c *= mix(vec3(1.), vec3(.3, .32, .38), refl * smoothstep(.1, -.5, d.y) * .86);
    c += vec3(1.) * key * .6;
  }
  return c;
}

vec3 glass(vec3 p, vec3 n, vec3 rd){
  float c = max(dot(-rd, n), 0.);
  float fr = .05 + .95 * pow(1. - c, 5.);
  vec3 rf = env(M * reflect(rd, n), 1.);
  vec3 ri = refract(rd, n, 1. / 1.47);
  vec3 q = p - n * .008;
  /* 在玻璃里往前走,找从哪儿出去:每步不超过 .08,出去以后再二分几次落到表面上(不然出射点偏了,球里会出一圈圈的环) */
  float tt = 0., tp = 0.; bool outside = false;
  for (int i = 0; i < 40; i++) { float f = map(q + ri * tt); if (f > 0.) { outside = true; break; } tp = tt; tt += clamp(-f * .95, .008, .08); }
  if (outside) for (int i = 0; i < 5; i++) { float tm = .5 * (tp + tt); if (map(q + ri * tm) > 0.) tt = tm; else tp = tm; }
  vec3 n2 = nrm(q + ri * tt), tr = vec3(0.);
  if (!outside || dot(n2, ri) < .02) n2 = ri;
  for (int k = 0; k < 3; k++) {
    float ior = 1.47 + float(k - 1) * .024;                       /* 三个颜色折射率不一样 = 色散 */
    vec3 a = refract(rd, n, 1. / ior), b = refract(a, -n2, ior);
    if (dot(b, b) < .01) b = reflect(a, -n2);
    tr[k] = env(M * b, 0.)[k];
  }
  tr *= pow(D > .5 ? vec3(.9, .93, 1.) : vec3(.94, .96, 1.), vec3(tt * 1.8));
  return mix(tr, rf, fr);
}
vec3 chrome(vec3 n, vec3 rd){
  float c = max(dot(-rd, n), 0.);
  vec3 rf = env(M * reflect(rd, n), 1.);
  return rf * mix(vec3(.92, .93, .96), vec3(1.), pow(1. - c, 5.)) + (D > .5 ? vec3(.012, .014, .02) : vec3(0.));
}
/* 珠光:一层薄膜,颜色只跟「看过去的角度」有关 —— 正对着是一个色,越往边上色相转得越多;转一下就换一轮。
   底下是偏白的漫反射,上面叠影棚的反射(也被薄膜染了色) */
vec3 pearl(vec3 n, vec3 rd){
  float c = max(dot(-rd, n), 0.);
  vec3 wn = M * n;
  float ph = c * .8 + wn.y * .16 + wn.x * .1;
  vec3 film = .5 + .5 * cos(6.28318 * (ph + vec3(0., .33, .67)) + 2.1);
  float fr = pow(1. - c, 3.5);
  float dif = .62 + .38 * max(dot(wn, normalize(vec3(-.4, .72, .56))), 0.);
  vec3 rf = env(M * reflect(rd, n), 1.);
  vec3 body = mix(vec3(.97, .96, 1.), film, .66) * dif;
  return body * .74 + rf * mix(film, vec3(1.), .35 + .65 * fr) * (.2 + .8 * fr) * .9;
}
/* 黏土:不反光。一盏主灯的软阴影 + 缝里的暗(环境遮蔽) + 背光面一点冷的补光 */
vec3 clay(vec3 p, vec3 n, vec3 rd){
  vec3 L = normalize(vec3(-.5, .74, .5)), wn = M * n, lo = L * M;
  float sh = 1., t = .04;
  for (int i = 0; i < 20; i++) { float h = map(p + lo * t); sh = min(sh, 7. * h / t); t += clamp(h, .02, .1); if (t > 1.7) break; }
  sh = smoothstep(0., 1., clamp(sh, 0., 1.));
  float ao = 0., sc = 1.;
  for (int i = 1; i <= 5; i++) { float hr = .035 * float(i); ao += (hr - map(p + n * hr)) * sc; sc *= .72; }
  ao = clamp(1. - 2.4 * ao, 0., 1.);
  float wrap = clamp(dot(wn, L) * .62 + .38, 0., 1.);
  vec3 col = TINT * (wrap * mix(.42, 1., sh) * 1.02 + .16) * mix(.5, 1., ao);
  col += TINT * vec3(.5, .62, 1.) * .2 * clamp(-wn.x * .6 + .4, 0., 1.) * ao;          /* 背光面的冷补光 */
  vec3 hv = normalize(L - M * rd);
  col += vec3(1.) * pow(max(dot(wn, hv), 0.), 26.) * .13 * sh;                          /* 一点很钝的高光 */
  col += TINT * pow(1. - max(dot(-rd, n), 0.), 3.) * .16;                               /* 边上一圈绒 */
  return col;
}
/* —— 小家伙身上的颜色:哪一个离得最近就是哪一个;五官是按位置「画」在正面上的 —— */
float ell(vec2 p, vec2 c, vec2 r){ return (length((p - c) / r) - 1.) * min(r.x, r.y); }
vec3 paint(vec3 p, out float gloss){
  float a = dYel(p), b = dOra(p), c = dPur(p), d = dBub(p);
  const float px = .0055;
  const vec3 K = vec3(.05, .04, .05);
  vec2 look = P * .013;
  gloss = 0.;
  if (a <= min(b, min(c, d))) {
    vec3 q = p - C1();
    vec3 col = mix(vec3(1., .85, .2), vec3(1., .68, .1), smoothstep(.12, .46, length(q.xy)) * .4);
    if (q.z > 0.) {
      vec2 e1 = vec2(.075, .1), e2 = vec2(.26, .1);
      float w = min(ell(q.xy, e1, vec2(.058, .064)), ell(q.xy, e2, vec2(.056, .064)));
      col = mix(col, vec3(1.), 1. - smoothstep(-px, px, w));
      /* 眼睛:平时是笑眯眯的「^」(原图就是);被碰着的时候睁开,黑眼珠跟着鼠标 */
      vec2 u1 = q.xy - e1 + vec2(0., .016), u2 = q.xy - e2 + vec2(0., .016);
      float arcs = min(max(abs(length(u1) - .025) - .0105, -u1.y), max(abs(length(u2) - .025) - .0105, -u2.y));
      float pup = min(length(q.xy - e1 - look * 1.7) - .028, length(q.xy - e2 - look * 1.7) - .028);
      col = mix(col, K, 1. - smoothstep(-px, px, mix(arcs, pup, Q)));
      vec2 m = q.xy - vec2(.17, -.115);
      float mo = max(length(m * vec2(1., .8)) - (.056 + .012 * Q), m.y - .032);                 /* 张着的嘴:上边是平的,下边是圆的 */
      col = mix(col, K, 1. - smoothstep(-px, px, mo));
    }
    return col;
  }
  if (b <= min(c, d)) {
    vec3 q = p - C2();
    vec3 col = mix(vec3(1., .45, .08), vec3(1., .62, .2), smoothstep(.04, .32, length(q.xy)));
    if (q.z > 0.) {
      vec2 e1 = vec2(-.15, -.01), e2 = vec2(.055, .012);
      col = mix(col, vec3(1.), 1. - smoothstep(-px, px, min(length(q.xy - e1) - .047, length(q.xy - e2) - .047)));
      float bl = 1. - .93 * smoothstep(.035, 0., abs(fract(T * .21) - .5));                     /* 隔几秒眨一下 */
      vec2 o = vec2(.008, -.004) + look;
      col = mix(col, K, 1. - smoothstep(-px, px, min(ell(q.xy, e1 + o, vec2(.024, .024 * bl)), ell(q.xy, e2 + o, vec2(.024, .024 * bl)))));
      vec2 sm = q.xy - vec2(-.05, -.008);
      col = mix(col, K, 1. - smoothstep(-px, px, max(abs(length(sm) - .03) - .0085, sm.y + .008)));
    }
    return col;
  }
  if (c <= d) {
    vec3 q = pur(p);
    vec3 col = mix(vec3(.66, .6, 1.), vec3(.8, .76, 1.), smoothstep(.26, .36, length(q.xy)));
    if (q.z > 0.) {
      vec2 e1 = vec2(.0, .312), e2 = vec2(.07, .305), o = look * .6;
      col = mix(col, K, 1. - smoothstep(-px, px, min(ell(q.xy, e1 + o, vec2(.015, .025)), ell(q.xy, e2 + o, vec2(.015, .025)))));
      col = mix(col, vec3(1.), 1. - smoothstep(-px * .6, px * .6, min(length(q.xy - e1 - o - vec2(-.004, .013)) - .0065, length(q.xy - e2 - o - vec2(-.004, .013)) - .0065)));
    }
    return col;
  }
  vec3 q = bub(p);
  vec3 col = mix(vec3(.2, .38, .96), vec3(.36, .53, 1.), smoothstep(-.13, .13, q.y));
  if (q.z > 0.) {
    vec2 uv = q.xy / vec2(.37, .13) * .5 + .5;
    col = mix(col, vec3(1.), texture(TX, uv).a * step(abs(uv.x - .5), .5) * step(abs(uv.y - .5), .5));
  }
  gloss = 1.;
  return col;
}
/* 表面的颗粒:三层不同粗细的噪声叠起来 —— 粗的是捏出来的起伏,细的是绒面的颗粒 */
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.1, .2, .3)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
float grain(vec3 p){ return vn(p * 11.) * .4 + vn(p * 44.) * .36 + vn(p * 110.) * .24; }
/* 玩具的材质:不反光的软胶 / 绒面。一盏主灯的软阴影 + 缝里的暗;表面有颗粒(法线跟着起伏,颜色也带一点深浅);边上一圈绒光。
   气泡(gloss = 1)是光滑的硬塑料:没有颗粒,有一块清楚的高光 */
vec3 toy(vec3 p, vec3 n, vec3 rd, vec3 alb, float gloss){
  if (gloss < .5) {
    const float e = .003;
    float g0 = grain(p);
    vec3 gr = (vec3(grain(p + vec3(e, 0., 0.)), grain(p + vec3(0., e, 0.)), grain(p + vec3(0., 0., e))) - g0) / e;
    n = normalize(n - (gr - n * dot(gr, n)) * .0052);
    alb *= .94 + .12 * g0;
  }
  vec3 L = normalize(vec3(-.5, .74, .5)), wn = M * n, lo = L * M;
  float sh = 1., t = .04;
  for (int i = 0; i < 22; i++) { float h = map(p + lo * t); sh = min(sh, 8. * h / t); t += clamp(h, .02, .1); if (t > 1.9) break; }
  sh = smoothstep(0., 1., clamp(sh, 0., 1.));
  float ao = 0., sc = 1.;
  for (int i = 1; i <= 5; i++) { float hr = .035 * float(i); ao += (hr - map(p + n * hr)) * sc; sc *= .72; }
  ao = clamp(1. - 2.2 * ao, 0., 1.);
  float ndv = max(dot(-rd, n), 0.), wrap = clamp(dot(wn, L) * .58 + .42, 0., 1.);
  vec3 col = alb * (wrap * mix(.56, 1., sh) * .98 + .25) * mix(.6, 1., ao);
  col += alb * vec3(.6, .7, 1.) * .14 * clamp(-wn.x * .6 + .4, 0., 1.) * ao;            /* 背光面的冷补光 */
  col += alb * vec3(1., .9, .8) * .12 * clamp(-wn.y * .5 + .5, 0., 1.) * ao;            /* 底下一点暖的反光:玩具的暗部不发灰 */
  vec3 hv = normalize(L - M * rd);
  if (gloss > .5) {
    col += vec3(1.) * pow(max(dot(wn, hv), 0.), 70.) * .6 * sh;                         /* 硬塑料:一块清楚的高光 */
    col += vec3(.75, .85, 1.) * pow(1. - ndv, 4.) * .3;
  } else {
    col += vec3(1.) * pow(max(dot(wn, hv), 0.), 14.) * .07 * sh;
    col += mix(alb, vec3(1.), .55) * pow(1. - ndv, 2.4) * .34 * mix(.6, 1., ao);        /* 边上一圈绒光 */
  }
  return col;
}
/* —— IP 小人的颜色和材质:衣服是黑的漆面(靠影棚的反光和边上一圈光显出形状),靴子是红的漆面,脸和手是不反光的肤色 —— */
vec3 paintFig(vec3 p, out float gloss){
  vec3 q = fq(p);
  float a = dSuit(q), b = dHead(q), c = dBoot(q), d = dHand(q);
  const float px = .004;
  gloss = 1.;
  if (c <= min(a, min(b, d))) return vec3(.8, .07, .08);
  if (d <= min(a, b)) { gloss = 0.; return vec3(1., .83, .74); }
  if (b <= a) {
    vec3 h = q - HEAD;
    /* 头发:盖住头顶和后脑勺,前面一道齐刘海;发髻整个是黑的 */
    if (length(q - BUN) - .04 < length(h) - .09 || h.y > .022 - .12 * abs(h.x) || h.z < -.012) return vec3(.03, .03, .035);
    gloss = 0.;
    vec3 col = vec3(1., .84, .76);
    vec2 look = P * .006;
    col = mix(col, vec3(1., .56, .52), .5 * (1. - smoothstep(.012, .03, min(length(h.xy - vec2(-.048, -.034)), length(h.xy - vec2(.048, -.034))))));   /* 腮红 */
    float bl = 1. - .9 * smoothstep(.03, 0., abs(fract(T * .23) - .5));                       /* 隔几秒眨一下 */
    float eye = min(ell(h.xy, vec2(-.03, -.012) + look, vec2(.0085, .0105 * bl)), ell(h.xy, vec2(.03, -.012) + look, vec2(.0085, .0105 * bl)));
    col = mix(col, vec3(.05, .04, .05), 1. - smoothstep(-px, px, eye));
    vec2 m = h.xy - vec2(0., -.043);
    col = mix(col, vec3(.72, .2, .2), 1. - smoothstep(-px, px, max(length(m) - (.009 + .006 * Q), m.y - .004)));   /* 小嘴;挥手的时候张大一点 */
    return col;
  }
  return vec3(.032, .032, .038);
}
vec3 lacquer(vec3 p, vec3 n, vec3 rd, vec3 alb, float gloss){
  vec3 L = normalize(vec3(-.5, .74, .5)), wn = M * n, lo = L * M;
  float sh = 1., t = .04;
  for (int i = 0; i < 22; i++) { float h = map(p + lo * t); sh = min(sh, 8. * h / t); t += clamp(h, .02, .1); if (t > 1.9) break; }
  sh = smoothstep(0., 1., clamp(sh, 0., 1.));
  float ao = 0., sc = 1.;
  for (int i = 1; i <= 5; i++) { float hr = .035 * float(i); ao += (hr - map(p + n * hr)) * sc; sc *= .72; }
  ao = clamp(1. - 2.2 * ao, 0., 1.);
  float ndv = max(dot(-rd, n), 0.), wrap = clamp(dot(wn, L) * .58 + .42, 0., 1.);
  vec3 col = alb * (wrap * mix(.5, 1., sh) + .24) * mix(.6, 1., ao);
  vec3 hv = normalize(L - M * rd);
  float nh = max(dot(wn, hv), 0.);
  if (gloss > .5) {
    float fr = .045 + .955 * pow(1. - ndv, 5.);
    col += env(M * reflect(rd, n), 1.) * fr * mix(.5, 1., ao) * (D > .5 ? 1. : .55);          /* 漆面上映着影棚 */
    col += vec3(1.) * (pow(nh, 5.) * .07 + pow(nh, 18.) * .2 + pow(nh, 140.) * .5) * sh;       /* 一大片很淡的光 + 一片柔光 + 一个小亮点:圆身子看得出是球 */
    if (D > .5) col += vec3(.46, .52, .7) * pow(1. - ndv, 2.4) * .26 * mix(.5, 1., ao);        /* 暗场:边上一圈冷光,黑衣服才不会和黑背景糊成一片 */
  } else {
    col += alb * vec3(1., .9, .8) * .1 * clamp(-wn.y * .5 + .5, 0., 1.) * ao;
    col += vec3(1.) * pow(nh, 20.) * .1 * sh + mix(alb, vec3(1.), .5) * pow(1. - ndv, 2.6) * .22;
  }
  return col;
}
void main(){
  vec3 ro = vec3(0., 0., 4.6), rd = normalize(vec3(v, -4.6));
  vec3 po = ro * M, pd = rd * M;                                   /* 光线变到物体坐标里 */
  float t = 3.3, md = 1e3; bool hit = false;
  for (int i = 0; i < 84; i++) {
    float de = map(po + pd * t);
    md = min(md, de);
    if (de < 6e-4) { hit = true; break; }
    t += max(de * .92, 6e-4);
    if (t > 5.9) break;
  }
  float px = 2. / R.y;
  float al = hit ? 1. : 1. - smoothstep(0., px * 1.5, md);
  if (al <= 0.) { o = vec4(0.); return; }
  vec3 p = po + pd * t, n = nrm(p);
  if (dot(n, pd) > 0.) n = normalize(n - pd * dot(n, pd) * 1.02);   /* 擦边时法线别朝后 */
  vec3 c;
  if (MAT == 4) { float gs; vec3 alb = paint(p, gs); c = toy(p, n, pd, alb, gs); }
  else if (MAT == 5) { float gs; vec3 alb = paintFig(p, gs); c = lacquer(p, n, pd, alb, gs); }
  else c = MAT == 0 ? glass(p, n, pd) : MAT == 1 ? chrome(n, pd) : MAT == 2 ? pearl(n, pd) : clay(p, n, pd);
  if (D > .5 && MAT < 2) { vec3 kn = vec3(.76); c = mix(c, kn + (1. - kn) * tanh((c - kn) / (1. - kn)), step(kn, c)); }
  c = clamp(c, 0., 1.);
  o = vec4(c * al, al);
}`;

export type Draw = { shape: number; mat: number; yaw: number; pitch: number; roll?: number; t: number; q: number; dark: boolean; bg: [number, number, number]; tint?: [number, number, number]; p?: [number, number] };
export type GL = { draw(cv: HTMLCanvasElement, d: Draw): void; /** 气泡上的字:一张画好白字的画布 */ text(src: HTMLCanvasElement): void; dispose(): void };

/* 建那个共用的画布。设备没有 WebGL2 → 返回 null,那几件立体物件就不出现(其余照常) */
export function createGL(): GL | null {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram()!;
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) console.warn('[spread/gl]', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr));
    return null;
  }
  gl.useProgram(pr);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(pr, n);
  const u = { R: U('R'), M: U('M'), S: U('S'), MAT: U('MAT'), T: U('T'), D: U('D'), Q: U('Q'), BG: U('BG'), TINT: U('TINT'), P: U('P') };
  /* 气泡上的字是一张贴图;没给之前先放一个透明的点 */
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U('TX'), 0);
  const m = new Float32Array(9);
  return {
    draw(cv, d) {
      const w = cv.width, h = cv.height;
      if (!w || !h) return;
      if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
      gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      /* 物体 → 世界:先绕自己的 z 转(roll),再抬头低头(pitch),最后左右转(yaw)。按列存 */
      const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw), cp = Math.cos(d.pitch), sp = Math.sin(d.pitch), cr = Math.cos(d.roll ?? 0), sr = Math.sin(d.roll ?? 0);
      const a = [cy, 0, -sy, sy * sp, cp, cy * sp, sy * cp, -sp, cy * cp];          // Ry · Rx,按列
      m[0] = a[0] * cr + a[3] * sr; m[1] = a[1] * cr + a[4] * sr; m[2] = a[2] * cr + a[5] * sr;
      m[3] = -a[0] * sr + a[3] * cr; m[4] = -a[1] * sr + a[4] * cr; m[5] = -a[2] * sr + a[5] * cr;
      m[6] = a[6]; m[7] = a[7]; m[8] = a[8];
      gl.uniform2f(u.R, w, h); gl.uniformMatrix3fv(u.M, false, m);
      gl.uniform1i(u.S, d.shape); gl.uniform1i(u.MAT, d.mat);
      gl.uniform1f(u.T, d.t); gl.uniform1f(u.D, d.dark ? 1 : 0); gl.uniform1f(u.Q, d.q);
      gl.uniform3f(u.BG, d.bg[0], d.bg[1], d.bg[2]);
      const tint = d.tint ?? [1, 1, 1];
      gl.uniform3f(u.TINT, tint[0], tint[1], tint[2]);
      gl.uniform2f(u.P, d.p?.[0] ?? 0, d.p?.[1] ?? 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const g = cv.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, w, h);
      g.drawImage(c, 0, c.height - h, w, h, 0, 0, w, h);
    },
    text(src) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
