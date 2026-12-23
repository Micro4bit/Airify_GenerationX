import { activeCodes } from './metro.js'

// Staggered display coordinates. ISO codes link the schematic to service coverage.
const layout = [
  [2, '57 ชร เชียงราย'],
  [0, '58 มส แม่ฮ่องสอน|50 ชม เชียงใหม่|56 พย พะเยา|55 นน น่าน'],
  [1, '51 ลพ ลำพูน|52 ลป ลำปาง|54 พร แพร่|53 อต อุตรดิตถ์|||38 บก บึงกาฬ'],
  [
    0,
    '63 ตก ตาก|64 สท สุโขทัย|65 พล พิษณุโลก|67 พช เพชรบูรณ์|42 ลย เลย|43 นค หนองคาย|47 สน สกลนคร|48 นพ นครพนม',
  ],
  [
    1,
    '62 กพ กำแพงเพชร|66 พจ พิจิตร|60 นว นครสวรรค์|39 นภ หนองบัวลำภู|41 อด อุดรธานี|46 กส กาฬสินธุ์|49 มห มุกดาหาร',
  ],
  [
    0,
    '61 อน อุทัยธานี|18 ชน ชัยนาท|16 ลบ ลพบุรี|36 ชย ชัยภูมิ|40 ขก ขอนแก่น|44 มค มหาสารคาม|45 รอ ร้อยเอ็ด|37 อจ อำนาจเจริญ',
  ],
  [
    0,
    '71 กจ กาญจนบุรี|72 สพ สุพรรณบุรี|17 สห สิงห์บุรี|15 อท อ่างทอง|19 สบ สระบุรี|30 นม นครราชสีมา|35 ยส ยโสธร|34 อบ อุบลราชธานี',
  ],
  [
    0,
    '70 รบ ราชบุรี|73 นฐ นครปฐม|14 อย พระนครศรีอยุธยา|13 ปท ปทุมธานี|26 นย นครนายก|31 บร บุรีรัมย์|32 สร สุรินทร์|33 ศก ศรีสะเกษ',
  ],
  [
    1,
    '75 สส สมุทรสงคราม|74 สค สมุทรสาคร|12 นบ นนทบุรี|10 กทม กรุงเทพมหานคร|25 ปจ ปราจีนบุรี|27 สก สระแก้ว',
  ],
  [
    1,
    '76 พบ เพชรบุรี||11 สป สมุทรปราการ|24 ฉช ฉะเชิงเทรา|20 ชบ ชลบุรี|22 จบ จันทบุรี',
  ],
  [1, '77 ปข ประจวบคีรีขันธ์||||21 รย ระยอง|23 ตร ตราด'],
  [1, '86 ชพ ชุมพร'],
  [1, '85 รน ระนอง|84 สฎ สุราษฎร์ธานี'],
  [0, '82 พง พังงา|81 กบ กระบี่|80 นศ นครศรีธรรมราช'],
  [0, '83 ภก ภูเก็ต|92 ตง ตรัง|93 พท พัทลุง'],
  [1, '91 สต สตูล|90 สข สงขลา|94 ปน ปัตตานี'],
  [3, '95 ยล ยะลา|96 นธ นราธิวาส'],
]
export const provinces = layout.flatMap(([start, line], row) =>
  line.split('|').flatMap((value, i) => {
    if (!value) return []
    const [code, short, name] = value.split(' ')
    return [
      {
        code,
        short,
        name,
        x: 26 + (start + i + (row % 2) / 2) * 50,
        y: 30 + row * 43.3,
      },
    ]
  }),
)
export const names = new Map(provinces.map((p) => [p.code, p.name]))
export function drawThailand(svg, select) {
  const ns = 'http://www.w3.org/2000/svg'
  svg.setAttribute('viewBox', '0 0 430 754')
  for (const { code, short, name, x, y } of provinces) {
    const g = document.createElementNS(ns, 'g')
    const active = activeCodes.includes(code)
    g.setAttribute('transform', 'translate(' + x + ' ' + y + ')')
    g.setAttribute('data-province', code)
    g.setAttribute('role', 'button')
    g.setAttribute('aria-disabled', String(!active))
    g.setAttribute('aria-label', name + (active ? '' : ' ยังไม่เปิดบริการ'))
    const title = document.createElementNS(ns, 'title')
    title.textContent = g.getAttribute('aria-label')
    const shape = document.createElementNS(ns, 'polygon')
    shape.setAttribute(
      'points',
      '0,-27 23.4,-13.5 23.4,13.5 0,27 -23.4,13.5 -23.4,-13.5',
    )
    const label = document.createElementNS(ns, 'text')
    label.setAttribute('text-anchor', 'middle')
    label.setAttribute('y', '5')
    label.textContent = short
    g.append(title, shape, label)
    if (active) {
      g.setAttribute('tabindex', '0')
      g.addEventListener('click', () => select(code))
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          select(code)
        }
      })
    }
    svg.append(g)
  }
}
