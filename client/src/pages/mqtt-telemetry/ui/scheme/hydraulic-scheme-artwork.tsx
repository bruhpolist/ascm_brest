// Vector artwork ported from mnemoscheme-developer/scheme.svg; no raster assets.
import { memo, type ReactNode } from 'react'

export const HydraulicSchemeArtwork = memo(function HydraulicSchemeArtwork({ flow, pressure, pressureUnit, water, waterUnit, pressureCritical, waterCritical }: {
  pressureCritical?: boolean; waterCritical?: boolean; flow: ReactNode; pressure: string; pressureUnit: string; water: string; waterUnit: string
}) {
  return <>
<defs><linearGradient id="steel" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#8d9eac" />
<stop offset=".28" stopColor="#e6edf2" />
<stop offset=".53" stopColor="#f5f8fb" />
<stop offset="1" stopColor="#a0b1bf" /></linearGradient>
<linearGradient id="steel-face" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#edf3f7" />
<stop offset=".5" stopColor="#d6e0e8" />
<stop offset="1" stopColor="#a7b8c6" /></linearGradient>
<linearGradient id="vessel-red" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#991b32" />
<stop offset=".24" stopColor="#cb344b" />
<stop offset=".48" stopColor="#d44255" />
<stop offset=".76" stopColor="#b4213c" />
<stop offset="1" stopColor="#8e182f" /></linearGradient>
<linearGradient id="pump-red" x1="0" y1="0" x2=".2" y2="1"><stop stopColor="#be384a" />
<stop offset=".45" stopColor="#a3293d" />
<stop offset="1" stopColor="#7d1d31" /></linearGradient>
<linearGradient id="meter-blue" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#338bc3" />
<stop offset=".45" stopColor="#1b75af" />
<stop offset="1" stopColor="#135382" /></linearGradient>
<linearGradient id="dial-face" x1="0" y1="0" x2=".3" y2="1"><stop stopColor="#ffffff" />
<stop offset="1" stopColor="#edf3f7" /></linearGradient>
<linearGradient id="canister" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#dce5eb" />
<stop offset=".22" stopColor="#f9fbfc" />
<stop offset=".67" stopColor="#f0f5f7" />
<stop offset="1" stopColor="#cfdae3" /></linearGradient></defs>
<g id="sheet"><rect width="1920" height="1200" fill="#ffffff" />
<rect x="56" y="42" width="4" height="63" fill="#2e8ab5" />
<text x="78" y="44" fill="#607c91" fontFamily="Segoe UI, Arial, sans-serif" fontSize="12" fontWeight="600" textAnchor="start" letterSpacing="2">ТЕХНОЛОГИЧЕСКАЯ СХЕМА</text>
<text x="76" y="86" fill="#1f3448" fontFamily="Segoe UI, Arial, sans-serif" fontSize="36" fontWeight="600" textAnchor="start">Гидравлический стенд</text>
<text x="78" y="115" fill="#6a7e8f" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="400" textAnchor="start">Мнемосхема установки</text>
<text x="1864" y="67" fill="#365d79" fontFamily="Segoe UI, Arial, sans-serif" fontSize="13" fontWeight="600" textAnchor="end" letterSpacing="1.6">СХЕМА 01</text>
<text x="1864" y="95" fill="#728492" fontFamily="Segoe UI, Arial, sans-serif" fontSize="16" fontWeight="400" textAnchor="end">Эскиз по фотографии</text>
<line x1="56" y1="145" x2="1864" y2="145" stroke="#d5e0e8" strokeWidth="1" />
<line x1="1440" y1="192" x2="1440" y2="1096" stroke="#d9e3ea" strokeWidth="1" /></g>
<g id="pipework"><path id="pipe-main-shell" d="M1074 430 H324 Q300 430 300 454 V946 Q300 970 324 970 H1276 Q1300 970 1300 946 V454 Q1300 430 1276 430 H1126" fill="none" stroke="#8196a8" strokeWidth="40" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-tank-branch-shell" d="M1100 399 V522 Q1100 540 1118 540 H1300" fill="none" stroke="#8196a8" strokeWidth="32" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-side-branch-shell" d="M1300 860 H1128" fill="none" stroke="#8196a8" strokeWidth="32" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-main-lining" d="M1074 430 H324 Q300 430 300 454 V946 Q300 970 324 970 H1276 Q1300 970 1300 946 V454 Q1300 430 1276 430 H1126" fill="none" stroke="#edf3f7" strokeWidth="37" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-tank-branch-lining" d="M1100 399 V522 Q1100 540 1118 540 H1300" fill="none" stroke="#edf3f7" strokeWidth="29" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-side-branch-lining" d="M1300 860 H1128" fill="none" stroke="#edf3f7" strokeWidth="29" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-main-water" d="M1074 430 H324 Q300 430 300 454 V946 Q300 970 324 970 H1276 Q1300 970 1300 946 V454 Q1300 430 1276 430 H1126" fill="none" stroke="#359bc5" strokeWidth="28" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-tank-branch-water" d="M1100 399 V522 Q1100 540 1118 540 H1300" fill="none" stroke="#359bc5" strokeWidth="20" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-side-branch-water" d="M1300 860 H1128" fill="none" stroke="#359bc5" strokeWidth="20" strokeLinejoin="round" strokeLinecap="butt" />
<path id="pipe-main-water-sheen" d="M1074 430 H324 Q300 430 300 454 V946 Q300 970 324 970 H1276 Q1300 970 1300 946 V454 Q1300 430 1276 430 H1126" fill="none" stroke="#7cc8e3" strokeWidth="2" strokeOpacity=".45" strokeLinejoin="round" /></g>
{flow}
<g id="B1-vessel"><path d="M1030 236 C1030 204 1057 192 1100 192 C1143 192 1170 204 1170 236 V342 C1170 371 1145 387 1100 387 C1055 387 1030 371 1030 342 Z" fill="url(#vessel-red)" stroke="#8c2136" strokeWidth="1.4" strokeLinejoin="round" />
<path d="M1032 283 Q1100 294 1168 283" fill="none" stroke="#9b2840" strokeWidth="1.2" strokeLinejoin="round" />
<rect x="1114" y="215" width="31" height="29" rx="1" fill="#e9eded" stroke="#b8c3ca" strokeWidth="1" />
<line x1="1120" y1="223" x2="1138" y2="223" stroke="#95a3ac" strokeWidth="1" />
<line x1="1120" y1="229" x2="1138" y2="229" stroke="#95a3ac" strokeWidth="1" />
<line x1="1120" y1="235" x2="1132" y2="235" stroke="#95a3ac" strokeWidth="1" />
<ellipse cx="1100" cy="382" rx="32" ry="12" fill="#6c808e" stroke="#405561" strokeWidth="1.5" />
<ellipse cx="1100" cy="378" rx="31" ry="12" fill="url(#steel)" stroke="#5d7482" strokeWidth="1.5" />
<ellipse cx="1077" cy="377" rx="3" ry="3" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="1075.2" y1="377" x2="1078.8" y2="377" stroke="#536875" strokeWidth="1" />
<ellipse cx="1123" cy="377" rx="3" ry="3" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="1121.2" y1="377" x2="1124.8" y2="377" stroke="#536875" strokeWidth="1" />
<ellipse cx="1088" cy="386" rx="2.5" ry="2.5" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="1086.5" y1="386" x2="1089.5" y2="386" stroke="#536875" strokeWidth="1" />
<ellipse cx="1112" cy="386" rx="2.5" ry="2.5" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="1110.5" y1="386" x2="1113.5" y2="386" stroke="#536875" strokeWidth="1" />
<rect x="1086" y="382" width="28" height="24" rx="1" fill="url(#steel)" stroke="#5d7482" strokeWidth="1.5" />
<line x1="1088" y1="394" x2="1112" y2="394" stroke="#7a909f" strokeWidth="1" />
<line x1="1088" y1="400" x2="1112" y2="400" stroke="#7a909f" strokeWidth="1" />
<text x="1210" y="250" fill="#235d83" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="650" textAnchor="start">B1</text>
<text x="1210" y="283" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="22" fontWeight="400" textAnchor="start">Мембранный</text>
<text x="1210" y="312" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="22" fontWeight="400" textAnchor="start">бак*</text></g>
<g id="F1-meter"><rect id="F1-metal-spigots" x="609" y="410" width="282" height="40" rx="1" fill="url(#steel-face)" stroke="#6e8291" strokeWidth="1.3" />
<rect id="F1-blue-spigots" x="646" y="405" width="208" height="50" rx="3" fill="url(#meter-blue)" stroke="#245c82" strokeWidth="1.3" />
<rect id="F1-union-1-sleeve" x="610" y="403" width="40" height="54" rx="2" fill="url(#steel-face)" stroke="#607481" strokeWidth="1.2" />
<path id="F1-union-1-nut" d="M607 413 L614 398 H646 L653 413 V447 L646 462 H614 L607 447 Z" fill="url(#steel)" stroke="#607481" strokeWidth="1.2" strokeLinejoin="round" />
<path id="F1-union-1-edges" d="M615 404 V456 M645 404 V456" fill="none" stroke="#a8bac6" strokeWidth="0.9" strokeLinejoin="round" />
<rect id="F1-union-2-sleeve" x="850" y="403" width="40" height="54" rx="2" fill="url(#steel-face)" stroke="#607481" strokeWidth="1.2" />
<path id="F1-union-2-nut" d="M847 413 L854 398 H886 L893 413 V447 L886 462 H854 L847 447 Z" fill="url(#steel)" stroke="#607481" strokeWidth="1.2" strokeLinejoin="round" />
<path id="F1-union-2-edges" d="M855 404 V456 M885 404 V456" fill="none" stroke="#a8bac6" strokeWidth="0.9" strokeLinejoin="round" />
<circle id="F1-cast-blue-body" cx="750" cy="430" r="78" fill="url(#meter-blue)" stroke="#215c84" strokeWidth="1.5" />
<circle id="F1-body-casting-seam" cx="750" cy="430" r="72" fill="none" stroke="#5a9bc4" strokeWidth="0.8" />
<circle id="F1-dial-steel-rim" cx="750" cy="430" r="64" fill="url(#steel)" stroke="#607a8b" strokeWidth="1.5" />
<circle id="F1-dial-rim-inner" cx="750" cy="430" r="59" fill="#d7e2e9" stroke="#93a8b8" strokeWidth="1" />
<circle id="F1-dial-face" cx="750" cy="430" r="54" fill="url(#dial-face)" stroke="#839ba9" strokeWidth="1" />
<circle id="F1-dial-face-print-ring" cx="750" cy="430" r="49" fill="none" stroke="#d6e0e7" strokeWidth="0.7" />
<text x="750" y="399" textAnchor="middle" fontSize="9" fill="#506a7d">{waterUnit}</text>
<rect id="F1-register-frame" x="710" y="407" width="80" height="23" rx="2" fill={waterCritical ? '#fee2e2' : '#dce5eb'} stroke="#8ea4b5" strokeWidth="0.9" />
<text x="750" y="423" textAnchor="middle" fontSize="12" fill="#253c51">{water}</text>
<circle id="F1-small-dial-1" cx="726" cy="453" r="10" fill="#f9fbfc" stroke="#99aebb" strokeWidth="0.8" />
<path id="F1-small-dial-1-tick-0" d="M732.8 453 L734.5 453" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-1" d="M730.8083261120685 457.8083261120685 L732.0104076400856 459.01040764008565" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-2" d="M726 459.8 L726 461.5" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-3" d="M721.1916738879315 457.8083261120685 L719.9895923599144 459.01040764008565" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-4" d="M719.2 453 L717.5 453" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-5" d="M721.1916738879315 448.1916738879315 L719.9895923599144 446.98959235991435" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-6" d="M726 446.2 L726 444.5" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-1-tick-7" d="M730.8083261120685 448.1916738879315 L732.0104076400856 446.98959235991435" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<text id="F1-small-dial-1-reading" x="726" y="456" fill="#657f90" fontFamily="Segoe UI, Arial, sans-serif" fontSize="8" fontWeight="400" textAnchor="middle">—</text>
<circle id="F1-small-dial-2" cx="774" cy="453" r="10" fill="#f9fbfc" stroke="#99aebb" strokeWidth="0.8" />
<path id="F1-small-dial-2-tick-0" d="M780.8 453 L782.5 453" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-1" d="M778.8083261120685 457.8083261120685 L780.0104076400856 459.01040764008565" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-2" d="M774 459.8 L774 461.5" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-3" d="M769.1916738879315 457.8083261120685 L767.9895923599144 459.01040764008565" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-4" d="M767.2 453 L765.5 453" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-5" d="M769.1916738879315 448.1916738879315 L767.9895923599144 446.98959235991435" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-6" d="M774 446.2 L774 444.5" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<path id="F1-small-dial-2-tick-7" d="M778.8083261120685 448.1916738879315 L780.0104076400856 446.98959235991435" fill="none" stroke="#8a9da9" strokeWidth="0.65" strokeLinejoin="round" />
<text id="F1-small-dial-2-reading" x="774" y="456" fill="#657f90" fontFamily="Segoe UI, Arial, sans-serif" fontSize="8" fontWeight="400" textAnchor="middle">—</text>
<circle id="F1-flow-wheel-ring" cx="750" cy="453" r="8" fill="#f8f2f3" stroke="#c2949b" strokeWidth="0.7" />
<path id="F1-flow-wheel" d="M750 453 L750 447 Q756 447 756 452 Z M750 453 L756 456 Q753 462 748 458 Z M750 453 L745 456 Q741 451 747 448 Z" fill="#a64b58" stroke="none" strokeWidth="0" strokeLinejoin="round" />
<circle id="F1-flow-wheel-hub" cx="750" cy="453" r="1.7" fill="#f5e5e8" stroke="none" strokeWidth="0" />
<text id="F1-equipment-id" x="750" y="283" fill="#235d83" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="650" textAnchor="middle">F1</text>
<text id="F1-equipment-name" x="750" y="316" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="22" fontWeight="400" textAnchor="middle">Счётчик воды</text></g>
<g id="H1-pump"><rect x="600" y="947" width="300" height="46" rx="1" fill="#becbd4" stroke="#536c7c" strokeWidth="1.5" />
<rect x="601" y="943" width="40" height="54" rx="2" fill="url(#steel-face)" stroke="#607481" strokeWidth="1.5" />
<path d="M598 953 L605 938 H637 L644 953 V987 L637 1002 H605 L598 987 Z" fill="url(#steel)" stroke="#607481" strokeWidth="1.5" strokeLinejoin="round" />
<line x1="606" y1="944" x2="606" y2="996" stroke="#aab8c2" strokeWidth="1" />
<line x1="636" y1="944" x2="636" y2="996" stroke="#aab8c2" strokeWidth="1" />
<rect x="859" y="943" width="40" height="54" rx="2" fill="url(#steel-face)" stroke="#607481" strokeWidth="1.5" />
<path d="M856 953 L863 938 H895 L902 953 V987 L895 1002 H863 L856 987 Z" fill="url(#steel)" stroke="#607481" strokeWidth="1.5" strokeLinejoin="round" />
<line x1="864" y1="944" x2="864" y2="996" stroke="#aab8c2" strokeWidth="1" />
<line x1="894" y1="944" x2="894" y2="996" stroke="#aab8c2" strokeWidth="1" />
<path d="M648 946 H682 Q692 909 729 905 H776 Q815 913 821 946 H852 V993 H818 Q802 1040 758 1044 H734 Q690 1039 681 993 H648 Z" fill="url(#pump-red)" stroke="#5e2630" strokeWidth="1.3" strokeLinejoin="round" />
<path d="M689 987 Q702 1030 750 1035 Q795 1033 812 992" fill="none" stroke="#bf4752" strokeWidth="1.3" strokeLinejoin="round" />
<rect x="700" y="864" width="108" height="43" rx="3" fill="#771e2e" stroke="#50202a" strokeWidth="1.3" />
<rect x="705" y="868" width="98" height="29" rx="1" fill="#ac3341" stroke="#741f2e" strokeWidth="1.2" />
<line x1="708" y1="872" x2="800" y2="872" stroke="#cf5e68" strokeWidth="1.5" />
<rect x="687" y="876" width="13" height="21" rx="3" fill="#323d45" stroke="#26333c" strokeWidth="1" />
<ellipse cx="750" cy="972" rx="62" ry="62" fill="url(#pump-red)" stroke="#61222d" strokeWidth="1.3" />
<ellipse cx="750" cy="972" rx="51" ry="51" fill="#222b31" stroke="#596770" strokeWidth="1.5" />
<ellipse cx="750" cy="972" rx="45" ry="45" fill="#2c353a" stroke="#1c252a" strokeWidth="1" />
<text x="750" y="945" fill="#d9dfe1" fontFamily="Segoe UI, Arial, sans-serif" fontSize="9" fontWeight="700" textAnchor="middle">НАСОС</text>
<text x="750" y="958" fill="#c8d3d8" fontFamily="Segoe UI, Arial, sans-serif" fontSize="9" fontWeight="400" textAnchor="middle">Н1</text>
<line x1="720" y1="978" x2="734" y2="978" stroke="#8a9ba5" strokeWidth="1" />
<line x1="766" y1="978" x2="780" y2="978" stroke="#8a9ba5" strokeWidth="1" />
<line x1="724" y1="985" x2="735" y2="985" stroke="#8a9ba5" strokeWidth="1" />
<line x1="765" y1="985" x2="777" y2="985" stroke="#8a9ba5" strokeWidth="1" />
<ellipse cx="750" cy="979" rx="13" ry="13" fill="url(#steel)" stroke="#7e8a91" strokeWidth="1.5" />
<line x1="746" y1="969" x2="754" y2="989" stroke="#5d6870" strokeWidth="1.3" />
<ellipse cx="750" cy="917" rx="3.5" ry="3.5" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="747.9" y1="917" x2="752.1" y2="917" stroke="#536875" strokeWidth="1" />
<ellipse cx="805" cy="972" rx="3.5" ry="3.5" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="802.9" y1="972" x2="807.1" y2="972" stroke="#536875" strokeWidth="1" />
<ellipse cx="750" cy="1027" rx="3.5" ry="3.5" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="747.9" y1="1027" x2="752.1" y2="1027" stroke="#536875" strokeWidth="1" />
<ellipse cx="695" cy="972" rx="3.5" ry="3.5" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="692.9" y1="972" x2="697.1" y2="972" stroke="#536875" strokeWidth="1" />
<text x="750" y="1087" fill="#235d83" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="650" textAnchor="middle">Н1</text>
<text x="750" y="1118" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="22" fontWeight="400" textAnchor="middle">Циркуляционный насос</text></g>
<g id="PI1-gauge"><rect x="1285" y="729" width="30" height="31" rx="2" fill="#b5bfc1" stroke="#607480" strokeWidth="1.5" />
<rect x="1287" y="738" width="26" height="16" rx="1" fill="#cab07c" stroke="#8c784e" strokeWidth="1" />
<ellipse cx="1300" cy="688" rx="56" ry="56" fill="url(#steel)" stroke="#506776" strokeWidth="1.3" />
<ellipse cx="1300" cy="688" rx="50" ry="50" fill="#9aafbe" stroke="#637b8a" strokeWidth="1" />
<ellipse cx="1300" cy="688" rx="46" ry="46" fill="url(#dial-face)" stroke="#536d7d" strokeWidth="1.5" />
<line x1="1276.6654762208439" y1="711.334523779156" x2="1271.0086219713517" y2="716.9913780286485" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1270.9432735574123" y1="710.9064761244639" x2="1267.8020058338896" y2="713.3828519217031" stroke="#3d515e" strokeWidth="1" />
<line x1="1268.4523139188987" y1="707.3324468944901" x2="1265.0417532614822" y2="709.4224411533539" stroke="#3d515e" strokeWidth="1" />
<line x1="1266.398702568472" y1="703.4904102888848" x2="1262.7661298731716" y2="705.1650492390346" stroke="#3d515e" strokeWidth="1" />
<line x1="1264.8109088970793" y1="699.433628791873" x2="1261.0066828318986" y2="700.6696967693729" stroke="#3d515e" strokeWidth="1" />
<line x1="1267.6340857466935" y1="694.4379806265322" x2="1259.7878035034676" y2="695.9987032026612" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1263.1140586518743" y1="690.9029865419303" x2="1259.1263893169416" y2="691.2168229248416" stroke="#3d515e" strokeWidth="1" />
<line x1="1263.0285256590932" y1="686.5473868169145" x2="1259.0316095141304" y2="686.3903475538782" stroke="#3d515e" strokeWidth="1" />
<line x1="1263.45553139798" y1="682.2119247935115" x2="1259.5047780355994" y2="681.5861869333505" stroke="#3d515e" strokeWidth="1" />
<line x1="1264.3891562512151" y1="677.9567033549922" x2="1260.5393353054005" y2="676.870941555532" stroke="#3d515e" strokeWidth="1" />
<line x1="1269.5119754271275" y1="675.371446731952" x2="1262.1209391670372" y2="672.3099792730313" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1267.7176477383066" y1="669.9210140646127" x2="1264.2276637100153" y2="667.9665290986248" stroke="#3d515e" strokeWidth="1" />
<line x1="1270.0663712081268" y1="666.2519456651785" x2="1266.8303032306271" y2="663.9008046560086" stroke="#3d515e" strokeWidth="1" />
<line x1="1272.8300671508796" y1="662.8843724152812" x2="1269.8927771131368" y2="660.1691694331494" stroke="#3d515e" strokeWidth="1" />
<line x1="1275.9704222117832" y1="659.8649792727989" x2="1273.3726300184624" y2="656.8233554103988" stroke="#3d515e" strokeWidth="1" />
<line x1="1281.6661823103532" y1="660.5615027940161" x2="1277.2216204461963" y2="653.9097458955956" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1283.2023515096369" y1="655.0327586050304" x2="1281.3863895106786" y2="651.468732508277" stroke="#3d515e" strokeWidth="1" />
<line x1="1287.1936688881328" y1="653.2869205708681" x2="1285.8092006598229" y2="649.5341552271782" stroke="#3d515e" strokeWidth="1" />
<line x1="1291.3625215373315" y1="652.022312945286" x2="1290.4287400819078" y2="648.1328332636953" stroke="#3d515e" strokeWidth="1" />
<line x1="1295.65111629406" y1="651.2564670926678" x2="1295.1809667042287" y2="647.284193264848" stroke="#3d515e" strokeWidth="1" />
<line x1="1300" y1="655" x2="1300" y2="647" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1304.34888370594" y1="651.2564670926678" x2="1304.8190332957713" y2="647.284193264848" stroke="#3d515e" strokeWidth="1" />
<line x1="1308.6374784626685" y1="652.022312945286" x2="1309.571259918092" y2="648.1328332636953" stroke="#3d515e" strokeWidth="1" />
<line x1="1312.8063311118672" y1="653.2869205708681" x2="1314.1907993401771" y2="649.5341552271782" stroke="#3d515e" strokeWidth="1" />
<line x1="1316.7976484903631" y1="655.0327586050304" x2="1318.6136104893214" y2="651.468732508277" stroke="#3d515e" strokeWidth="1" />
<line x1="1318.3338176896468" y1="660.561502794016" x2="1322.7783795538037" y2="653.9097458955956" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1324.0295777882168" y1="659.8649792727989" x2="1326.6273699815376" y2="656.8233554103988" stroke="#3d515e" strokeWidth="1" />
<line x1="1327.1699328491204" y1="662.8843724152812" x2="1330.1072228868632" y2="660.1691694331494" stroke="#3d515e" strokeWidth="1" />
<line x1="1329.9336287918732" y1="666.2519456651785" x2="1333.1696967693729" y2="663.9008046560086" stroke="#3d515e" strokeWidth="1" />
<line x1="1332.2823522616934" y1="669.9210140646127" x2="1335.7723362899847" y2="667.9665290986248" stroke="#3d515e" strokeWidth="1" />
<line x1="1330.4880245728725" y1="675.371446731952" x2="1337.8790608329628" y2="672.3099792730313" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1335.6108437487849" y1="677.9567033549922" x2="1339.4606646945995" y2="676.870941555532" stroke="#3d515e" strokeWidth="1" />
<line x1="1336.54446860202" y1="682.2119247935115" x2="1340.4952219644006" y2="681.5861869333505" stroke="#3d515e" strokeWidth="1" />
<line x1="1336.9714743409068" y1="686.5473868169145" x2="1340.9683904858696" y2="686.3903475538782" stroke="#3d515e" strokeWidth="1" />
<line x1="1336.8859413481257" y1="690.9029865419302" x2="1340.8736106830584" y2="691.2168229248416" stroke="#3d515e" strokeWidth="1" />
<line x1="1332.3659142533065" y1="694.4379806265322" x2="1340.2121964965324" y2="695.9987032026612" stroke="#3d515e" strokeWidth="1.5" />
<line x1="1335.1890911029207" y1="699.433628791873" x2="1338.9933171681014" y2="700.6696967693729" stroke="#3d515e" strokeWidth="1" />
<line x1="1333.601297431528" y1="703.4904102888848" x2="1337.2338701268284" y2="705.1650492390345" stroke="#3d515e" strokeWidth="1" />
<line x1="1331.5476860811013" y1="707.3324468944901" x2="1334.9582467385178" y2="709.4224411533539" stroke="#3d515e" strokeWidth="1" />
<line x1="1329.0567264425877" y1="710.9064761244638" x2="1332.1979941661107" y2="713.3828519217031" stroke="#3d515e" strokeWidth="1" />
<line x1="1323.3345237791561" y1="711.334523779156" x2="1328.9913780286486" y2="716.9913780286485" stroke="#3d515e" strokeWidth="1.5" />
{pressureCritical && <rect x="1273" y="674" width="54" height="28" rx="5" fill="#fee2e2" />}
<text x="1300" y="695" textAnchor="middle" fontSize="20" fill="#344c5b">{pressure}</text>
<text x="1300" y="718" fill="#526977" fontFamily="Segoe UI, Arial, sans-serif" fontSize="10" fontWeight="400" textAnchor="middle">{pressureUnit}</text>
<text x="1110" y="675" fill="#235d83" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="650" textAnchor="start">PI1</text>
<text x="1110" y="707" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="22" fontWeight="400" textAnchor="start">Манометр</text></g>
<g id="K1-valve"><rect x="1131" y="843" width="121" height="34" rx="1" fill="url(#steel-face)" stroke="#647b8a" strokeWidth="1.5" />
<path d="M1160 835 H1217 L1226 845 V875 L1217 885 H1160 L1151 876 V844 Z" fill="url(#steel-face)" stroke="#647b8a" strokeWidth="1.5" strokeLinejoin="round" />
<rect x="1122" y="838" width="29" height="44" rx="2" fill="url(#steel)" stroke="#647b8a" strokeWidth="1.5" />
<line x1="1125" y1="843" x2="1148" y2="843" stroke="#8196a3" strokeWidth="1" />
<line x1="1125" y1="850" x2="1148" y2="850" stroke="#8196a3" strokeWidth="1" />
<line x1="1125" y1="857" x2="1148" y2="857" stroke="#8196a3" strokeWidth="1" />
<line x1="1125" y1="864" x2="1148" y2="864" stroke="#8196a3" strokeWidth="1" />
<line x1="1125" y1="871" x2="1148" y2="871" stroke="#8196a3" strokeWidth="1" />
<line x1="1125" y1="878" x2="1148" y2="878" stroke="#8196a3" strokeWidth="1" />
<rect x="1178" y="813" width="25" height="29" rx="2" fill="#c2a76c" stroke="#8d794c" strokeWidth="1" />
<path d="M1186 781 H1196 V900 H1186 Z" fill="url(#steel)" stroke="#5d7586" strokeWidth="1.5" strokeLinejoin="round" />
<ellipse cx="1191" cy="829" rx="11" ry="11" fill="url(#steel)" stroke="#607b8a" strokeWidth="1.5" />
<ellipse cx="1191" cy="829" rx="4" ry="4" fill="#d4dce1" stroke="#536875" strokeWidth="1" />
<line x1="1188.6" y1="829" x2="1193.4" y2="829" stroke="#536875" strokeWidth="1" />
<line x1="1188" y1="785" x2="1194" y2="785" stroke="#e7eef1" strokeWidth="1" />
<text x="1102" y="789" fill="#235d83" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="650" textAnchor="start">К1</text>
<text x="1090" y="930" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="22" fontWeight="400" textAnchor="start">Боковой кран</text></g>
<g id="fitting-left-top"><path d="M300 548 H270 V509" fill="none" stroke="#687f8e" strokeWidth="20" strokeLinejoin="round" />
<path d="M300 548 H270 V509" fill="none" stroke="#ced9df" strokeWidth="14" strokeLinejoin="round" />
<path d="M256 511 L252 503 V475 L258 467 H281 L288 475 V503 L282 511 Z" fill="url(#steel)" stroke="#647b88" strokeWidth="1.5" strokeLinejoin="round" />
<rect x="263" y="456" width="15" height="15" rx="2" fill="#b6c6d0" stroke="#637b89" strokeWidth="1" /></g>
<g id="fitting-left-middle"><rect x="230" y="687" width="70" height="26" rx="0" fill="#c3d1da" stroke="#667f8e" strokeWidth="1.5" />
<path d="M226 681 H248 L256 690 V710 L248 718 H226 L217 710 V690 Z" fill="url(#steel)" stroke="#667f8e" strokeWidth="1.5" strokeLinejoin="round" />
<rect x="201" y="688" width="20" height="24" rx="3" fill="#edf2f2" stroke="#9dabb4" strokeWidth="1" />
<rect x="189" y="692" width="13" height="16" rx="2" fill="#c1cbd1" stroke="#6f8693" strokeWidth="1" />
<line x1="176" y1="700" x2="190" y2="700" stroke="#3b4c57" strokeWidth="3" /></g>
<g id="fitting-left-bottom"><rect x="278" y="817" width="44" height="83" rx="2" fill="url(#steel-face)" stroke="#617785" strokeWidth="1.5" />
<path d="M272 826 L267 834 V883 L272 893 H328 L333 883 V834 L328 826 Z" fill="url(#steel)" stroke="#5a7180" strokeWidth="1.5" strokeLinejoin="round" />
<line x1="271" y1="834" x2="329" y2="834" stroke="#7a8f9e" strokeWidth="1.2" />
<line x1="271" y1="843" x2="329" y2="843" stroke="#7a8f9e" strokeWidth="1.2" />
<line x1="271" y1="852" x2="329" y2="852" stroke="#7a8f9e" strokeWidth="1.2" />
<line x1="271" y1="861" x2="329" y2="861" stroke="#7a8f9e" strokeWidth="1.2" />
<line x1="271" y1="870" x2="329" y2="870" stroke="#7a8f9e" strokeWidth="1.2" />
<line x1="271" y1="879" x2="329" y2="879" stroke="#7a8f9e" strokeWidth="1.2" />
<line x1="271" y1="887" x2="329" y2="887" stroke="#7a8f9e" strokeWidth="1.2" />
<rect x="270" y="856" width="60" height="5" rx="0" fill="#635e60" stroke="#635e60" strokeWidth="0" />
<line x1="280" y1="828" x2="280" y2="892" stroke="#e8eef2" strokeWidth="1.5" />
<line x1="320" y1="828" x2="320" y2="892" stroke="#98acb8" strokeWidth="1" /></g>
<g id="module-cables"><path id="cable-left-module-to-side-fitting" data-from="module-left" data-to="fitting-left-middle" d="M104 623 V609 C104 591 176 591 176 620 V700" fill="none" stroke="#3d505d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
<path id="cable-right-module-to-water-meter-sheath" data-from="module-right" data-to="F1-meter" d="M750 509 V533 Q750 551 768 551 H845 Q863 551 863 569 V588" fill="none" stroke="#869ba8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
<path id="cable-right-module-to-water-meter-core" d="M750 509 V533 Q750 551 768 551 H845 Q863 551 863 569 V588" fill="none" stroke="#ecf0ef" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
<rect id="water-meter-cable-gland" x="745" y="503" width="10" height="12" rx="2" fill="#bacad4" stroke="#728a9b" strokeWidth="1" /></g>
<g id="module-left" transform="translate(-455 -10)"><path d="M547 632 L606 632 L621 644 V748 L608 760 H547 Z" fill="url(#steel-face)" stroke="#8a9ca8" strokeWidth="1.5" strokeLinejoin="round" />
<rect x="548" y="634" width="47" height="111" rx="1" fill="#7b929f" stroke="#6d8491" strokeWidth="1" />
<path d="M595 634 L607 641 V743 L595 745 Z" fill="#b5c5cf" stroke="#9caeb9" strokeWidth="1" strokeLinejoin="round" />
<rect x="555" y="646" width="32" height="6" rx="1" fill="#c7d6df" stroke="none" strokeWidth="0" />
<ellipse cx="571" cy="723" rx="11" ry="11" fill="#b0c2cd" stroke="#6c8492" strokeWidth="1" />
<path d="M571 716 V723 M566 719 C560 725 565 732 571 732 C578 732 582 725 576 719" fill="none" stroke="#e6edf1" strokeWidth="1.5" strokeLinejoin="round" />
<line x1="553" y1="750" x2="607" y2="750" stroke="#a1b5c1" strokeWidth="1" />
<line x1="553" y1="755" x2="604" y2="755" stroke="#a1b5c1" strokeWidth="1" /></g>
<g id="module-right" transform="translate(100 -50)"><path d="M704 651 Q704 636 722 632 H757 Q776 636 776 652 V735 Q773 751 757 752 H721 Q704 750 704 733 Z" fill="url(#dial-face)" stroke="#a6b7c1" strokeWidth="1.5" strokeLinejoin="round" />
<path d="M772 648 V733 Q772 745 759 749" fill="none" stroke="#ccd7dd" strokeWidth="2" strokeLinejoin="round" />
<ellipse cx="740" cy="650" rx="2.5" ry="2.5" fill="#a8b9c3" stroke="none" strokeWidth="0" />
<ellipse cx="740" cy="722" rx="12" ry="12" fill="#f6f8f8" stroke="#d9e2e7" strokeWidth="1" /></g>
<g id="separate-container"><path d="M1580 739 C1580 716 1608 695 1681 695 C1754 695 1782 716 1782 739 V953 C1782 982 1740 997 1681 997 C1622 997 1580 982 1580 953 Z" fill="url(#canister)" stroke="#9db1bd" strokeWidth="1.3" strokeLinejoin="round" />
<path d="M1582 789 Q1681 813 1780 789 M1582 836 Q1681 860 1780 836 M1582 884 Q1681 907 1780 884 M1582 932 Q1681 955 1780 932" fill="none" stroke="#c2d0d8" strokeWidth="1.6" strokeLinejoin="round" />
<ellipse cx="1681" cy="699" rx="73" ry="23" fill="#37959d" stroke="#277a89" strokeWidth="1.5" />
<rect x="1628" y="667" width="106" height="31" rx="4" fill="#23748a" stroke="#22667b" strokeWidth="1.5" />
<ellipse cx="1681" cy="668" rx="53" ry="17" fill="#2c889f" stroke="#216b81" strokeWidth="1.5" />
<line x1="1637" y1="662" x2="1637" y2="682" stroke="#236d81" strokeWidth="1.4" />
<line x1="1651.5" y1="662" x2="1651.5" y2="682" stroke="#236d81" strokeWidth="1.4" />
<line x1="1666" y1="662" x2="1666" y2="682" stroke="#236d81" strokeWidth="1.4" />
<line x1="1680.5" y1="662" x2="1680.5" y2="682" stroke="#236d81" strokeWidth="1.4" />
<line x1="1695" y1="662" x2="1695" y2="682" stroke="#236d81" strokeWidth="1.4" />
<line x1="1709.5" y1="662" x2="1709.5" y2="682" stroke="#236d81" strokeWidth="1.4" />
<line x1="1724" y1="662" x2="1724" y2="682" stroke="#236d81" strokeWidth="1.4" />
<path d="M1625 695 C1553 702 1565 746 1685 730 C1780 717 1813 684 1754 677" fill="none" stroke="#ac8b24" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
<path d="M1625 695 C1553 702 1565 746 1685 730 C1780 717 1813 684 1754 677" fill="none" stroke="#d8b341" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
<path d="M1754 677 C1815 704 1802 776 1782 820" fill="none" stroke="#c8a02b" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
<path d="M1782 820 L1774 838" fill="none" stroke="#637e8c" strokeWidth="10" strokeLinejoin="round" />
<rect x="1669" y="978" width="24" height="19" rx="2" fill="#baa678" stroke="#8c7a55" strokeWidth="1" />
<rect x="1672" y="992" width="18" height="23" rx="2" fill="#fafcfc" stroke="#a8b9c3" strokeWidth="1" />
<text x="1680" y="1059" fill="#243344" fontFamily="Segoe UI, Arial, sans-serif" fontSize="20" fontWeight="400" textAnchor="middle">Ёмкость со шлангом</text>
<text x="1680" y="1091" fill="#647681" fontFamily="Segoe UI, Arial, sans-serif" fontSize="18" fontWeight="400" textAnchor="middle">Подключение уточняется</text></g>
<g id="notes"><line x1="56" y1="1142" x2="1864" y2="1142" stroke="#d5e0e8" strokeWidth="1" />
<text x="56" y="1174" fill="#728694" fontFamily="Segoe UI, Arial, sans-serif" fontSize="16" fontWeight="400">* Тип бака уточняется по маркировке. Кабельные соединения показаны условно; анимация потока демонстрационная.</text></g>
</>
})
