// Original 32px vector faces. Render as CSS backgrounds; no external requests
// or changes to profile pictures. Keep the initials in the accessible text.
const circle = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#${c}"/>`;
const path = (d,c) => `<path d="${d}" fill="#${c}"/>`;
const pair = (x,y,r,c) => circle(x,y,r,c)+circle(32-x,y,r,c);
const ink = '242037', white = 'fff';
const eyes = pair(10,15,2,ink);
const nose = path('M12 20Q16 18 20 20L16 24Z',ink);
const head = c => circle(16,19,13,c);
const cream = 'ffe6ad';
const glints = pair(10,15,1.5,white);
const muzzle = c => circle(16,22,6,c)+nose;
// Species native to Vietnam, including the locally extinct Javan rhino.
// Index order also determines existing members' default pictures.
const faces = [
  ['Tê giác Java','ff816b',
    path('M10 14L6 3Q14 4 15 12L17 6L19 14','53506e')+
    path('M19 18Q24 15 26 5L29 21Z',white)+
    path('M0 27Q4 8 14 9L24 17Q32 16 31 24L27 28H0Z','969abd')+
    circle(14,15,2,ink)+circle(26,21,1.5,ink)+path('M15 23L31 24L25 26Z','53506e')],
  ['Chó sói đỏ','bedb49',
    path('M3 16L4 3L14 10H18L28 3L29 16Z','ad3723')+head('df5129')+
    path('M2 16L16 23L30 16V32H2Z',cream)+eyes+nose],
  ['Sao la','8ce6d0',
    path('M10 15L8 1L11 2L14 15H18L21 2L24 1L22 15Z',ink)+
    path('M10 19Q1 17 1 10L10 12Q16 7 22 12L31 10Q31 17 22 19L20 30H12Z','744132')+
    path('M7 13L13 12L14 22ZM25 13L19 12L18 22Z',white)+pair(10,18,1.7,ink)+circle(16,25,4,cream)+path('M12 24H20L16 28Z',ink)],
  ['Bò tót','ffbd50',
    path('M3 5Q16 19 29 5Q28 18 16 17Q4 18 3 5',white)+circle(16,19,11,'492f34')+
    path('M8 11Q16 2 24 11L16 14Z','cc9971')+glints+circle(16,24,6,'dfb296')+pair(13,24,1.4,ink)],
  ['Cu li nhỏ','ffdc27',
    head('965031')+pair(10,16,7,cream)+pair(10,15,5,ink)+pair(9,14,1.6,white)+
    path('M14 6H18L16 19Z',cream)+nose],
  ['Rái cá vuốt bé','56b8ef',
    pair(5,12,4,'763521')+head('a45835')+eyes+pair(12,22,6,cream)+nose+
    path('M10 21L0 19V21ZM10 23L1 25V23ZM22 21L32 19V21ZM22 23L31 25V23Z',ink)],
  ['Hồng hoàng','8ed9ff',
    circle(10,18,11,ink)+path('M0 19L9 26L18 23L15 32H2Z',cream)+
    path('M9 10L12 4Q25 0 26 11H18L15 8Z','f25b1b')+
    path('M14 10Q32 9 31 22L26 18L14 19Z','ffae00')+path('M14 17L29 17L16 21Z',white)+circle(9,14,3,'ed5437')+circle(9,14,1.5,white)],
  ['Báo gấm','567b61',
    pair(7,9,5,ink)+head('e2ab68')+pair(6,20,3,ink)+pair(11,9,2.5,'6f412b')+
    pair(10,15,3,'ffdf77')+eyes+pair(13,23,4,white)+nose],
  ['Chà vá chân nâu','5566ae',
    head(ink)+pair(7,19,7,white)+circle(16,17,10,'ff9b44')+
    path('M7 11L16 14L25 11L23 8H9Z',cream)+eyes+path('M11 21H21L16 24Z','ac3629')],
  ['Voi châu Á','ffab37',
    pair(6,14,8,'6779b7')+head('a3b6ef')+eyes+path('M8 19L9 27L13 19H19L23 27L24 19Z',white)+
    path('M13 17H19V26H23V31H13Z','405699')],
  ['Gấu ngựa','f089b7',
    pair(6,9,5,ink)+circle(16,18,13,ink)+glints+circle(16,20,5,'d59966')+
    path('M5 25L16 29L27 25L16 34Z',white)+path('M12 18H20L16 21Z',ink)],
  ['Cá sấu Xiêm','2755a3',
    head('68b845')+pair(10,10,6,'68b845')+pair(10,10,3.5,'ffed6a')+pair(10,10,1.7,ink)+
    path('M1 19Q16 10 31 19L28 26H4Z','aff05c')+pair(12,18,1.4,ink)+
    path('M2 22H30L26 27H6Z',ink)+path('M6 22H12L9 27ZM20 22H26L23 27Z',white)],
  ['Gà lôi lam mào trắng','a0dc55',
    head('243e77')+path('M6 11Q9 0 23 2L20 6L26 6L19 10Z',white)+
    pair(10,16,6,'ed3740')+eyes+path('M11 20L16 16L21 20L16 25Z',cream)],
  ['Voọc Hà Tĩnh','dbbcff',
    path('M9 11L16 1L21 10Z',ink)+head(ink)+path('M6 10Q-2 25 14 29L7 20ZM26 10Q34 25 18 29L25 20Z',white)+
    pair(11,16,2,'f2bb71')+path('M12 22H20L16 24Z','a6abbc')],
  ['Hổ Đông Dương','40647d',
    pair(7,9,4,ink)+head('ff9b19')+path('M13 4H19L16 13ZM1 16L9 20L1 22ZM31 16L23 20L31 22Z',ink)+eyes+pair(13,23,4,white)+nose],
  ['Công xanh','f4b5cd',
    pair(11,6,2,'097363')+circle(16,4,2,'097363')+path('M10 6L16 14L22 6L18 10L16 4L14 10Z',ink)+
    circle(16,20,11,'009e88')+pair(10,17,4,white)+pair(10,17,2,ink)+path('M11 21L16 17L21 21L16 27Z','ffba24')],
  ['Tê tê Java','c697f9',
    path('M0 26Q0 4 14 5Q23 5 25 18L31 24L25 26L14 23Z','8b482a')+
    path('M4 11L10 9L9 15ZM12 7L18 7L15 12ZM1 18L7 16L6 22ZM10 16L15 13L14 21Z','e49341')+
    path('M12 24L19 11L30 23L26 27Z',cream)+circle(20,17,2,ink)+circle(28,24,2,ink)],
  ['Thỏ vằn Trường Sơn','bad867',
    pair(10,8,4,'8d4929')+pair(10,8,2,'ffc196')+circle(16,21,12,'eb9956')+
    path('M4 16L11 20L4 20ZM28 16L21 20L28 20ZM13 9L16 16L19 9Z','70301b')+pair(11,17,2,ink)+muzzle(cream)],
  ['Sếu đầu đỏ','76bfbd',
    path('M4 32L11 14L20 18L17 32Z','d3dce6')+circle(14,13,9,'de3032')+
    path('M6 11L22 12L18 16H8Z',ink)+circle(16,13,1.6,white)+
    path('M21 12L32 19L20 17Z','ffcd6d')+path('M6 9L8 5L18 4L21 7Z','e6edf4')],
  ['Đồi mồi','1664a3',
    pair(5,23,6,'e6b244')+circle(16,17,13,'ffe18b')+
    path('M10 5L16 3L22 5L19 11H13ZM3 13L7 7L11 12ZM29 13L25 7L21 12Z','91502e')+
    pair(9,17,3,ink)+path('M10 21L16 19L22 21L16 27Z','ba6625')],
];

export const animalNames = faces.map(([name]) => name);

export function animalCSS() {
  return faces.map(([,bg,face],i) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#${bg}"/>${face}</svg>`;
    return `.avatar.ox-face-${i}:not(.has-picture){background:center/cover url("${encodeURI('data:image/svg+xml,'+svg).replaceAll('#','%23')}");color:transparent;border-width:0}`;
  }).join('\n');
}

// Stable when only a display name is available, including linked views.
export function faceIndex(name) {
  return [...name.trim().toLowerCase()].reduce((x,c)=>Math.imul(x^c.codePointAt(0),16777619)>>>0,202)%20;
}

export function patchAvatars(text) {
  return text.replace(/title:([\w$]+),className:`avatar \$\{/g,
    (_,name) => `title:${name},className:\`avatar ox-face-\${(${faceIndex})(${name})} \${`);
}
