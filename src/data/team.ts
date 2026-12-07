// The people behind Kinex, by institution. Photos live in public/img/contributors/; their public
// sources are recorded in public/img/contributors/sources.json. Without a photo, initials stand in;
// without a page, the name is not a link.
export interface Person { name: string; photo?: string; href?: string }
export const team: { name: string; people: Person[] }[] = [
  {
    name: 'Georgia Tech',
    people: [
      { name: 'Chenxiao Gao', photo: 'chenxiao-gao.jpg', href: 'https://about.gaocx.io/' },
      { name: 'Rushi Qiang', photo: 'rushi-qiang.jpg', href: 'https://rushi-q.github.io/' },
      { name: 'Yizhou Zhao', photo: 'yizhou-zhao.jpg', href: 'https://zhyzmath.github.io/' },
      { name: 'Huijie Tang', photo: 'huijie-tang.jpg', href: 'https://vincent252.github.io/' },
      { name: 'Bo Dai', photo: 'bo-dai.jpg', href: 'https://bo-dai.github.io/' },
    ],
  },
  {
    name: 'Harvard',
    people: [
      { name: 'Haitong Ma', photo: 'haitong-ma.jpg', href: 'https://mahaitongdae.github.io/' },
      { name: 'Yuyang Zhang', photo: 'yuyang-zhang.jpg', href: 'https://kempnerinstitute.harvard.edu/people/our-people/yuyang-zhang/' },
      { name: 'Lening Li', photo: 'lening-li.jpg', href: 'https://lening.li/' },
      { name: 'Na Li', photo: 'na-li.jpg', href: 'https://nali.seas.harvard.edu/' },
    ],
  },
];
