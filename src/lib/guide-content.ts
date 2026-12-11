// The body of each guide, keyed by the guide's id in DEFAULT_GUIDES.
// General technique only: no promises about what a specific product does.
export interface GuideBody {
  intro: string
  steps: { title: string; text: string }[]
  mistake: string          // the most common mistake
  productCategory?: string // category id in the shop to link to
}

export const GUIDE_BODIES: Record<string, GuideBody> = {
  '1': {
    intro: 'De flesta repor i lacken kommer från själva tvätten, inte från vägen. Ordningen du jobbar i och hur du rör svampen eller handsken avgör resultatet mer än vilket schampo du har.',
    steps: [
      { title: 'Tvätta i skugga på sval lack', text: 'Sol och varm plåt gör att vatten och medel torkar in och lämnar fläckar. Vänta tills lacken är sval eller ställ bilen i skugga.' },
      { title: 'Börja med fälgar och däck', text: 'De är smutsigast. Tar du dem sist stänker bromsdamm upp på den rena lacken.' },
      { title: 'Förtvätta och skölj av', text: 'Lägg på förtvätt eller avfettning nerifrån och upp, låt verka enligt etiketten och skölj av uppifrån och ner. Målet är att få bort så mycket smuts som möjligt innan du rör lacken.' },
      { title: 'Tvätta uppifrån och ner', text: 'Använd schampo och en ren tvätthandske. Börja på taket och sluta med trösklar och stötfångare. Raka drag, inget tryck, och skölj handsken ofta.' },
      { title: 'Skölj och torka', text: 'Skölj av allt schampo och torka med en stor, ren mikrofiberduk. Dutta eller dra duken med sin egen tyngd i stället för att gnugga.' },
    ],
    mistake: 'Att tvätta hela bilen med samma vatten och samma svamp. Smutsen från trösklarna hamnar då på motorhuven.',
    productCategory: 'tvatt',
  },
  '2': {
    intro: 'Maskinpolering handlar om att välja minsta möjliga slipverkan som ger resultatet du vill ha. Pad och polermedel jobbar ihop: en hård pad med ett grovt medel tar bort mest lack, en mjuk pad med ett fint medel ger mest glans.',
    steps: [
      { title: 'Tvätta, avfetta och lera lacken', text: 'Allt som sitter kvar på ytan dras runt av paden och ger nya repor. Lacken ska vara helt ren och torr.' },
      { title: 'Gör en provyta', text: 'Börja med den mildaste kombinationen på en yta på ungefär 40 × 40 cm. Räcker det inte går du upp ett steg i pad eller medel. Då tar du aldrig bort mer lack än nödvändigt.' },
      { title: 'Cutting, polishing eller finishing', text: 'Cutting-pad är hård och används för djupare repor och oxidering. Polishing-pad är medelhård och tar bort lätta swirl-märken. Finishing-pad är mjuk och används sist för djup och glans.' },
      { title: 'Jobba i korsmönster', text: 'Fördela medlet på låg hastighet, öka sedan och kör långsamt i överlappande drag, först vågrätt och sedan lodrätt. Håll paden plan mot ytan.' },
      { title: 'Torka av och kontrollera', text: 'Torka av resterna med en ren mikrofiberduk och granska ytan i starkt ljus innan du går vidare till nästa panel.' },
    ],
    mistake: 'Att börja med den grövsta kombinationen på hela bilen. Lack som är bortpolerad kommer inte tillbaka.',
    productCategory: 'polish',
  },
  '3': {
    intro: 'En ren interiör börjar med att få ut det lösa innan du tillför något vått. Jobba uppifrån och ner, så faller smutsen mot golvet som du tar sist.',
    steps: [
      { title: 'Töm och dammsug', text: 'Ta ut mattor och lösa saker. Dammsug säten, golv och springor noggrant. En mjuk borste lossar damm ur ventilationsgaller och sömmar.' },
      { title: 'Instrumentbräda och paneler', text: 'Spreja rengöringsmedlet på duken, inte direkt på ytan, så slipper du vätska i knappar och skärmar. Torka i raka drag och torka efter med en torr duk.' },
      { title: 'Knappar och trånga ytor', text: 'En liten pensel eller detaljborste lyfter smuts runt reglage, växelspak och luftutsläpp utan att repa.' },
      { title: 'Säten', text: 'Textil rengörs med textilrengöring och borste, och fukten sugs upp med duk eller våtsug. Läder rengörs med ett medel avsett för läder och en mjuk borste. Prova alltid på en yta som inte syns först.' },
      { title: 'Mattor och glas sist', text: 'Borsta och rengör mattorna utanför bilen och låt dem torka helt. Avsluta med rutorna på insidan, annars hamnar stänk från resten av arbetet på glaset.' },
    ],
    mistake: 'Att blöta ner säten och mattor för mycket. Fukt som blir kvar i stoppningen ger dålig lukt.',
    productCategory: 'interior',
  },
  '4': {
    intro: 'Vax, sealant och keramiskt skydd gör samma jobb på olika sätt: de lägger ett lager mellan lacken och omgivningen. Skillnaden ligger i hur länge lagret sitter och hur mycket förarbete det kräver.',
    steps: [
      { title: 'Vax', text: 'Ger varm glans och är lätt att lägga. Håller kortast av de tre och behöver läggas om oftast. Passar dig som tycker om att vårda bilen regelbundet.' },
      { title: 'Sealant', text: 'Ett syntetiskt skydd som håller längre än vax och tål tvätt bättre. Ett bra mellanting för en bil som används varje dag.' },
      { title: 'Keramiskt skydd', text: 'Håller längst och ger en hård, vattenavvisande yta. Kräver noggrann förberedelse och rätt förhållanden vid applicering, annars fäster det dåligt.' },
      { title: 'Förarbetet avgör hållbarheten', text: 'Oavsett val ska lacken vara tvättad, avfettad och fri från beläggningar. Skydd som läggs på smuts eller gamla rester släpper i förtid.' },
      { title: 'Sköt skyddet', text: 'Tvätta med ett milt schampo och undvik starka alkaliska medel i onödan. Då behåller ytan sin vattenavvisning längre.' },
    ],
    mistake: 'Att lägga ett nytt skydd ovanpå en lack som inte är ren. Det blir aldrig bättre än ytan det sitter på.',
    productCategory: 'polish',
  },
  '5': {
    intro: 'Bromsdamm är varmt metallstoft som bränner fast i fälgen. Det behöver lösas upp kemiskt och sedan lyftas bort med rätt borste – inte skrubbas bort med kraft.',
    steps: [
      { title: 'Låt fälgarna svalna', text: 'Fälgrengöring på varma fälgar och bromsskivor torkar in direkt och kan ge fläckar. Vänta tills de är svala.' },
      { title: 'Skölj av löst smuts', text: 'Spola fälg, däck och hjulhus så att grus och lös smuts försvinner innan du börjar borsta.' },
      { title: 'Lägg på fälgrengöring', text: 'Spreja en fälg i taget och låt medlet verka enligt etiketten. Låt det aldrig torka in.' },
      { title: 'Bearbeta med borste', text: 'En mjuk fälgborste för fälgsidan, en smal borste för fälgbanan in mot bromsen och en liten pensel runt muttrarna.' },
      { title: 'Skölj noga och torka', text: 'Skölj tills allt medel är borta, även i hjulhuset. Torka fälgen med en duk som bara används till fälgar.' },
    ],
    mistake: 'Att använda samma svamp eller handske på fälgarna som på lacken. Bromsdamm i svampen repar lacken nästa gång.',
    productCategory: 'falg',
  },
  '6': {
    intro: 'Avfettning tar bort trafikfilm, asfalt, gammalt vax och olja som vanligt schampo lämnar kvar. Sitter det kvar när du polerar dras det runt av paden och sätter igen den.',
    steps: [
      { title: 'Tvätta bilen först', text: 'Avfettningen ska jobba mot det som sitter fast, inte mot löst grus och damm.' },
      { title: 'Lägg på avfettning', text: 'Jobba på sval lack, en del av bilen i taget, nerifrån och upp. Följ doseringen på etiketten.' },
      { title: 'Låt verka – men inte torka', text: 'Medlet behöver tid för att lösa upp smutsen. Torkar det in kan det lämna ränder, så skölj i tid.' },
      { title: 'Skölj noga', text: 'Skölj uppifrån och ner tills vattnet rinner rent. Känn med handen: ytan ska vara slät och gnissla lätt.' },
      { title: 'Torka och kontrollera', text: 'Torka med ren mikrofiber. Känns ytan fortfarande sträv sitter det beläggningar kvar som behöver leras bort innan polering.' },
    ],
    mistake: 'Att hoppa över avfettningen för att spara tid. Paden sätter igen och polerresultatet blir ojämnt.',
    productCategory: 'tvatt',
  },
  '7': {
    intro: 'Tvåhinkmetoden skiljer rent schampovatten från smutsigt sköljvatten. Smutsen du lyfter från lacken hamnar i sköljhinken i stället för att följa med tillbaka till bilen.',
    steps: [
      { title: 'Ställ fram två hinkar', text: 'En med schampo och vatten, en med bara rent vatten. Har du gallerinsats i botten hålls smutsen kvar där nere.' },
      { title: 'Doppa i schampohinken', text: 'Ladda tvätthandsken med schampovatten och tvätta en panel åt gången, uppifrån och ner.' },
      { title: 'Skölj i vattenhinken', text: 'Efter varje panel sköljer du handsken i hinken med rent vatten och kramar ur den. Först därefter tillbaka i schampohinken.' },
      { title: 'Byt vatten vid behov', text: 'När sköljvattnet blivit grumligt gör det inte längre sitt jobb. Byt det, särskilt på en riktigt smutsig bil.' },
    ],
    mistake: 'Att glömma sköljhinken efter ett par paneler och doppa direkt i schampot igen. Då är du tillbaka på en hink.',
    productCategory: 'tvatt',
  },
  '8': {
    intro: 'Ett keramiskt skydd blir aldrig bättre än ytan det läggs på. Det mesta av arbetet ligger i förberedelsen. Själva appliceringen går fort, och det är där noggrannheten behövs mest.',
    steps: [
      { title: 'Tvätta, avfetta och lera', text: 'Lacken ska vara fri från smuts, trafikfilm och beläggningar. Allt som sitter kvar låses in under skyddet.' },
      { title: 'Polera vid behov', text: 'Repor och swirl-märken syns tydligare under ett blankt skydd. Rätta till lacken innan, inte efter.' },
      { title: 'Torka av med avfettande ytrengöring', text: 'Polerrester och oljor gör att skyddet inte fäster. Torka varje panel med ren duk tills ytan är helt fri från film.' },
      { title: 'Applicera en liten yta i taget', text: 'Lägg skyddet i korsmönster på en begränsad yta. Följ tillverkarens anvisning för hur länge det ska ligga innan avtorkning.' },
      { title: 'Torka av och kontrollera i ljus', text: 'Torka av med ren mikrofiber och granska ytan från flera vinklar. Rester som härdar blir svåra att få bort.' },
      { title: 'Låt härda', text: 'Håll bilen torr och ren under den härdningstid tillverkaren anger. Vänta med tvätt tills skyddet har härdat klart.' },
    ],
    mistake: 'Att lägga skyddet i direkt sol eller på för stor yta åt gången. Det hinner härda innan du har torkat av.',
    productCategory: 'polish',
  },
}
