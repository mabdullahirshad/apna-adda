// Apna Adda Quiz question bank.
// Har sawal Roman Urdu (ur) aur English (en) dono mein hai — same fact,
// options same order/meaning, answerIndex dono mein same.
// Categories: General Knowledge, Sports, Cricket, Films, History,
// Science, Pakistan, Animals. diff: 'Asaan' | 'Darmiyana' | 'Mushkil'.

export const QUIZ_BANK = [
  { cat: "General Knowledge", diff: "Asaan",
    ur: ["France ka darul hukumat konsa sheher hai?", ["Berlin", "Rome", "Paris", "London"], 2],
    en: ["What is the capital city of France?", ["Berlin", "Rome", "Paris", "London"], 2] },
  { cat: "General Knowledge", diff: "Asaan",
    ur: ["Japan ki currency ka naam kya hai?", ["Pound", "Yen", "Dollar", "Euro"], 1],
    en: ["What is the currency of Japan?", ["Pound", "Yen", "Dollar", "Euro"], 1] },
  { cat: "General Knowledge", diff: "Darmiyana",
    ur: ["Duniya ka sab se bara samandar konsa hai?", ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"], 3],
    en: ["Which is the largest ocean in the world?", ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"], 3] },
  { cat: "General Knowledge", diff: "Asaan",
    ur: ["Duniya mein kul kitne bar-e-azam (continents) hain?", ["7", "5", "6", "8"], 0],
    en: ["How many continents are there in the world?", ["7", "5", "6", "8"], 0] },
  { cat: "General Knowledge", diff: "Darmiyana",
    ur: ["Sab se chhota prime number konsa hai?", ["3", "2", "0", "1"], 1],
    en: ["What is the smallest prime number?", ["3", "2", "0", "1"], 1] },
  { cat: "General Knowledge", diff: "Asaan",
    ur: ["Neela aur peela rang milane se konsa rang banta hai?", ["Jamni (Purple)", "Narangi (Orange)", "Bhura (Brown)", "Hara (Green)"], 3],
    en: ["Which colour is made by mixing blue and yellow?", ["Purple", "Orange", "Brown", "Green"], 3] },
  { cat: "General Knowledge", diff: "Mushkil",
    ur: ["Sone (gold) ka chemical symbol kya hai?", ["Au", "Ag", "Fe", "Pb"], 0],
    en: ["What is the chemical symbol for gold?", ["Au", "Ag", "Fe", "Pb"], 0] },
  { cat: "General Knowledge", diff: "Darmiyana",
    ur: ["Mashhoor painting Mona Lisa kis ne banayi thi?", ["Vincent van Gogh", "Michelangelo", "Leonardo da Vinci", "Pablo Picasso"], 2],
    en: ["Who painted the famous Mona Lisa?", ["Vincent van Gogh", "Michelangelo", "Leonardo da Vinci", "Pablo Picasso"], 2] },
  { cat: "General Knowledge", diff: "Asaan",
    ur: ["Triangle ki kitni sides hoti hain?", ["4", "5", "6", "3"], 3],
    en: ["How many sides does a triangle have?", ["4", "5", "6", "3"], 3] },
  { cat: "General Knowledge", diff: "Mushkil",
    ur: ["Duniya ka sab se lamba darya aam tor par konsa mana jata hai?", ["Nile", "Amazon", "Yangtze", "Mississippi"], 0],
    en: ["Which river is generally considered the longest in the world?", ["Nile", "Amazon", "Yangtze", "Mississippi"], 0] },
  { cat: "General Knowledge", diff: "Darmiyana",
    ur: ["United Kingdom ki currency konsi hai?", ["Dollar", "Franc", "Pound Sterling", "Euro"], 2],
    en: ["What is the currency of the United Kingdom?", ["Dollar", "Franc", "Pound Sterling", "Euro"], 2] },
  { cat: "General Knowledge", diff: "Mushkil",
    ur: ["Chand par sab se pehle qadam rakhne wala insan kon tha?", ["Michael Collins", "Neil Armstrong", "Buzz Aldrin", "Yuri Gagarin"], 1],
    en: ["Who was the first person to step on the Moon?", ["Michael Collins", "Neil Armstrong", "Buzz Aldrin", "Yuri Gagarin"], 1] },
  { cat: "General Knowledge", diff: "Darmiyana",
    ur: ["Ek din mein kul kitne ghante hote hain?", ["24", "12", "20", "48"], 0],
    en: ["How many hours are there in a day?", ["24", "12", "20", "48"], 0] },
  { cat: "General Knowledge", diff: "Darmiyana",
    ur: ["Duniya ka sab se bara garam sehra konsa hai?", ["Gobi", "Thar", "Kalahari", "Sahara"], 3],
    en: ["Which is the largest hot desert in the world?", ["Gobi", "Thar", "Kalahari", "Sahara"], 3] },
  { cat: "General Knowledge", diff: "Mushkil",
    ur: ["United Nations ka headquarter kis sheher mein hai?", ["London", "New York", "Geneva", "Paris"], 1],
    en: ["In which city is the United Nations headquarters?", ["London", "New York", "Geneva", "Paris"], 1] },
  { cat: "General Knowledge", diff: "Mushkil",
    ur: ["Telephone ka mojad (inventor) kon mana jata hai?", ["Nikola Tesla", "Guglielmo Marconi", "Alexander Graham Bell", "Thomas Edison"], 2],
    en: ["Who is credited with inventing the telephone?", ["Nikola Tesla", "Guglielmo Marconi", "Alexander Graham Bell", "Thomas Edison"], 2] },
  { cat: "Sports", diff: "Asaan",
    ur: ["Football match mein ek team ke kitne khiladi maidan mein hote hain?", ["10", "12", "11", "9"], 2],
    en: ["How many players from one team are on the field in football?", ["10", "12", "11", "9"], 2] },
  { cat: "Sports", diff: "Asaan",
    ur: ["Olympic Games kitne saal baad hote hain?", ["5 saal", "4 saal", "2 saal", "3 saal"], 1],
    en: ["After how many years are the Olympic Games held?", ["5 years", "4 years", "2 years", "3 years"], 1] },
  { cat: "Sports", diff: "Darmiyana",
    ur: ["Tennis mein ek saal mein kitne Grand Slam tournaments hote hain?", ["3", "5", "6", "4"], 3],
    en: ["How many Grand Slam tournaments are there in tennis each year?", ["3", "5", "6", "4"], 3] },
  { cat: "Sports", diff: "Asaan",
    ur: ["Basketball mein aam field goal par kitne points milte hain?", ["2", "1", "3", "4"], 0],
    en: ["How many points is a normal field goal worth in basketball?", ["2", "1", "3", "4"], 0] },
  { cat: "Sports", diff: "Mushkil",
    ur: ["Marathon race ki lambai takreeban kitni hoti hai?", ["50 kilometre", "42 kilometre", "26 kilometre", "32 kilometre"], 1],
    en: ["About how long is a marathon race?", ["50 kilometres", "42 kilometres", "26 kilometres", "32 kilometres"], 1] },
  { cat: "Sports", diff: "Darmiyana",
    ur: ["FIFA World Cup pehli dafa kis saal hua tha?", ["1920", "1940", "1950", "1930"], 3],
    en: ["In which year was the first FIFA World Cup held?", ["1920", "1940", "1950", "1930"], 3] },
  { cat: "Sports", diff: "Asaan",
    ur: ["Badminton mein ball ki jagah kya istemal hota hai?", ["Shuttle (shuttlecock)", "Ball", "Puck", "Disc"], 0],
    en: ["What is used instead of a ball in badminton?", ["Shuttle (shuttlecock)", "Ball", "Puck", "Disc"], 0] },
  { cat: "Sports", diff: "Mushkil",
    ur: ["Usain Bolt kis mulk se hai?", ["Kenya", "Canada", "Jamaica", "America (USA)"], 2],
    en: ["Which country is Usain Bolt from?", ["Kenya", "Canada", "Jamaica", "United States (USA)"], 2] },
  { cat: "Sports", diff: "Darmiyana",
    ur: ["Snooker mein maximum break kitne points ka hota hai?", ["100", "120", "180", "147"], 3],
    en: ["What is a maximum break in snooker?", ["100", "120", "180", "147"], 3] },
  { cat: "Sports", diff: "Asaan",
    ur: ["Field hockey mein ek team ke kitne khiladi maidan mein hote hain?", ["11", "6", "9", "15"], 0],
    en: ["How many players from one team are on the field in field hockey?", ["11", "6", "9", "15"], 0] },
  { cat: "Sports", diff: "Mushkil",
    ur: ["Tour de France kis khel ki mashhoor race hai?", ["Swimming", "Rowing", "Cycling", "Running"], 2],
    en: ["Tour de France is a famous race in which sport?", ["Swimming", "Rowing", "Cycling", "Running"], 2] },
  { cat: "Sports", diff: "Mushkil",
    ur: ["Basketball ka mojad (inventor) kon tha?", ["Walter Camp", "James Naismith", "William Morgan", "Pierre de Coubertin"], 1],
    en: ["Who invented basketball?", ["Walter Camp", "James Naismith", "William Morgan", "Pierre de Coubertin"], 1] },
  { cat: "Sports", diff: "Asaan",
    ur: ["Boxing ring ki shakal kaisi hoti hai?", ["Square (chaukor)", "Circle (gol)", "Triangle", "Oval"], 0],
    en: ["What shape is a boxing ring?", ["Square", "Circle", "Triangle", "Oval"], 0] },
  { cat: "Sports", diff: "Darmiyana",
    ur: ["Golf ke standard round mein kitne holes hote hain?", ["9", "12", "24", "18"], 3],
    en: ["How many holes are there in a standard round of golf?", ["9", "12", "24", "18"], 3] },
  { cat: "Sports", diff: "Mushkil",
    ur: ["Pehle modern Olympic Games (1896) kis sheher mein hue thay?", ["London", "Athens", "Rome", "Paris"], 1],
    en: ["In which city were the first modern Olympic Games (1896) held?", ["London", "Athens", "Rome", "Paris"], 1] },
  { cat: "Sports", diff: "Darmiyana",
    ur: ["Volleyball mein ek team ke kitne khiladi court par hote hain?", ["7", "8", "6", "5"], 2],
    en: ["How many players from one team are on court in volleyball?", ["7", "8", "6", "5"], 2] },
  { cat: "Cricket", diff: "Asaan",
    ur: ["Cricket ke ek over mein kitni balls hoti hain?", ["5", "8", "6", "4"], 2],
    en: ["How many balls are there in one over in cricket?", ["5", "8", "6", "4"], 2] },
  { cat: "Cricket", diff: "Asaan",
    ur: ["Century mukammal karne ke liye kitne runs chahiye hote hain?", ["200", "100", "50", "150"], 1],
    en: ["How many runs are needed to complete a century?", ["200", "100", "50", "150"], 1] },
  { cat: "Cricket", diff: "Darmiyana",
    ur: ["Pakistan ne pehli dafa Cricket World Cup kis saal jeeta tha?", ["1987", "1996", "1999", "1992"], 3],
    en: ["In which year did Pakistan first win the Cricket World Cup?", ["1987", "1996", "1999", "1992"], 3] },
  { cat: "Cricket", diff: "Asaan",
    ur: ["LBW ka full form kya hai?", ["Leg Before Wicket", "Leg Behind Wicket", "Long Ball Wide", "Leg Before Wide"], 0],
    en: ["What does LBW stand for?", ["Leg Before Wicket", "Leg Behind Wicket", "Long Ball Wide", "Leg Before Wide"], 0] },
  { cat: "Cricket", diff: "Mushkil",
    ur: ["ODI cricket mein sab se zyada individual score (264) kis ka hai?", ["Chris Gayle", "Rohit Sharma", "Martin Guptill", "Virender Sehwag"], 1],
    en: ["Who holds the highest individual ODI score (264)?", ["Chris Gayle", "Rohit Sharma", "Martin Guptill", "Virender Sehwag"], 1] },
  { cat: "Cricket", diff: "Darmiyana",
    ur: ["T20 match mein har team kitne overs khelti hai?", ["10", "15", "25", "20"], 3],
    en: ["How many overs does each team play in a T20 match?", ["10", "15", "25", "20"], 3] },
  { cat: "Cricket", diff: "Darmiyana",
    ur: ["Cricket pitch ki lambai kitni hoti hai?", ["22 yards", "20 yards", "24 yards", "26 yards"], 0],
    en: ["How long is a cricket pitch?", ["22 yards", "20 yards", "24 yards", "26 yards"], 0] },
  { cat: "Cricket", diff: "Mushkil",
    ur: ["Pehla Test match kis saal khela gaya tha?", ["1900", "1928", "1877", "1882"], 2],
    en: ["In which year was the first Test match played?", ["1900", "1928", "1877", "1882"], 2] },
  { cat: "Cricket", diff: "Darmiyana",
    ur: ["Sachin Tendulkar ne international cricket mein kul kitni centuries banayi?", ["85", "90", "110", "100"], 3],
    en: ["How many centuries did Sachin Tendulkar score in international cricket?", ["85", "90", "110", "100"], 3] },
  { cat: "Cricket", diff: "Asaan",
    ur: ["Hat-trick ke liye lagatar kitni wickets leni hoti hain?", ["3", "2", "4", "5"], 0],
    en: ["How many consecutive wickets are needed for a hat-trick?", ["3", "2", "4", "5"], 0] },
  { cat: "Cricket", diff: "Mushkil",
    ur: ["ODI ki sab se tez century (31 balls) kis ne banayi thi?", ["Shahid Afridi", "Glenn Maxwell", "AB de Villiers", "Corey Anderson"], 2],
    en: ["Who scored the fastest ODI century (31 balls)?", ["Shahid Afridi", "Glenn Maxwell", "AB de Villiers", "Corey Anderson"], 2] },
  { cat: "Cricket", diff: "Darmiyana",
    ur: ["Ashes series kin do teams ke darmiyan hoti hai?", ["India aur Pakistan", "England aur Australia", "England aur New Zealand", "Australia aur South Africa"], 1],
    en: ["Between which two teams is the Ashes series played?", ["India and Pakistan", "England and Australia", "England and New Zealand", "Australia and South Africa"], 1] },
  { cat: "Cricket", diff: "Asaan",
    ur: ["Cricket mein duck ka matlab kitne runs par out hona hai?", ["0", "10", "50", "100"], 0],
    en: ["In cricket, a duck means getting out for how many runs?", ["0", "10", "50", "100"], 0] },
  { cat: "Cricket", diff: "Darmiyana",
    ur: ["IPL ka pehla season kis saal hua tha?", ["2005", "2010", "2012", "2008"], 3],
    en: ["In which year was the first IPL season held?", ["2005", "2010", "2012", "2008"], 3] },
  { cat: "Cricket", diff: "Mushkil",
    ur: ["Test cricket mein sab se zyada wickets (800) kis bowler ki hain?", ["Anil Kumble", "Muttiah Muralitharan", "Shane Warne", "James Anderson"], 1],
    en: ["Which bowler has the most Test wickets (800)?", ["Anil Kumble", "Muttiah Muralitharan", "Shane Warne", "James Anderson"], 1] },
  { cat: "Cricket", diff: "Mushkil",
    ur: ["Cricket mein DRS ka full form kya hai?", ["Decision Replay System", "Digital Review Screen", "Decision Review System", "Direct Review System"], 2],
    en: ["What does DRS stand for in cricket?", ["Decision Replay System", "Digital Review Screen", "Decision Review System", "Direct Review System"], 2] },
  { cat: "Films", diff: "Darmiyana",
    ur: ["Mashhoor film Sholay kis saal release hui thi?", ["1980", "1985", "1975", "1970"], 2],
    en: ["In which year was the famous film Sholay released?", ["1980", "1985", "1975", "1970"], 2] },
  { cat: "Films", diff: "Asaan",
    ur: ["Film Titanic ke director kon thay?", ["Ridley Scott", "James Cameron", "Steven Spielberg", "Christopher Nolan"], 1],
    en: ["Who directed the film Titanic?", ["Ridley Scott", "James Cameron", "Steven Spielberg", "Christopher Nolan"], 1] },
  { cat: "Films", diff: "Asaan",
    ur: ["Oscar award kis field mein diya jata hai?", ["Music", "Sports", "Literature", "Films"], 3],
    en: ["In which field are Oscar awards given?", ["Music", "Sports", "Literature", "Films"], 3] },
  { cat: "Films", diff: "Darmiyana",
    ur: ["DDLJ ka full naam kya hai?", ["Dilwale Dulhania Le Jayenge", "Dilwale Dulhan Le Jayenge", "Dil Se Dulhania Le Jayenge", "Dilwale Dulhania Le Aayenge"], 0],
    en: ["What is the full title of DDLJ?", ["Dilwale Dulhania Le Jayenge", "Dilwale Dulhan Le Jayenge", "Dil Se Dulhania Le Jayenge", "Dilwale Dulhania Le Aayenge"], 0] },
  { cat: "Films", diff: "Mushkil",
    ur: ["Pakistan ki pehli feature film konsi thi?", ["Chan Way", "Teri Yaad", "Hamari Duniya", "Do Ansoo"], 1],
    en: ["Which was Pakistan's first feature film?", ["Chan Way", "Teri Yaad", "Hamari Duniya", "Do Ansoo"], 1] },
  { cat: "Films", diff: "Darmiyana",
    ur: ["Pehli Harry Potter film kis saal release hui thi?", ["1999", "2003", "2005", "2001"], 3],
    en: ["In which year was the first Harry Potter film released?", ["1999", "2003", "2005", "2001"], 3] },
  { cat: "Films", diff: "Asaan",
    ur: ["Animated film Finding Nemo mein Nemo konsi machli hai?", ["Clownfish", "Shark", "Tuna", "Goldfish"], 0],
    en: ["In the animated film Finding Nemo, what kind of fish is Nemo?", ["Clownfish", "Shark", "Tuna", "Goldfish"], 0] },
  { cat: "Films", diff: "Mushkil",
    ur: ["Duniya ki sab se zyada kamai karne wali film konsi hai?", ["Avengers: Endgame", "Star Wars: The Force Awakens", "Avatar (2009)", "Titanic"], 2],
    en: ["Which is the highest-grossing film in the world?", ["Avengers: Endgame", "Star Wars: The Force Awakens", "Avatar (2009)", "Titanic"], 2] },
  { cat: "Films", diff: "Darmiyana",
    ur: ["Original film Maula Jatt kis saal release hui thi?", ["1975", "1983", "1990", "1979"], 3],
    en: ["In which year was the original film Maula Jatt released?", ["1975", "1983", "1990", "1979"], 3] },
  { cat: "Films", diff: "Asaan",
    ur: ["Bollywood mein King Khan kis actor ko kaha jata hai?", ["Shah Rukh Khan", "Salman Khan", "Aamir Khan", "Hrithik Roshan"], 0],
    en: ["Which actor is called King Khan in Bollywood?", ["Shah Rukh Khan", "Salman Khan", "Aamir Khan", "Hrithik Roshan"], 0] },
  { cat: "Films", diff: "Mushkil",
    ur: ["Pehli full-length animated feature film konsi thi?", ["Bambi", "Cinderella", "Snow White and the Seven Dwarfs", "Pinocchio"], 2],
    en: ["Which was the first full-length animated feature film?", ["Bambi", "Cinderella", "Snow White and the Seven Dwarfs", "Pinocchio"], 2] },
  { cat: "Films", diff: "Darmiyana",
    ur: ["Film Inception ke director kon hain?", ["Quentin Tarantino", "Christopher Nolan", "David Fincher", "Denis Villeneuve"], 1],
    en: ["Who directed the film Inception?", ["Quentin Tarantino", "Christopher Nolan", "David Fincher", "Denis Villeneuve"], 1] },
  { cat: "Films", diff: "Asaan",
    ur: ["Film Jurassic Park mein konsay bare janwar dikhaye gaye thay?", ["Dinosaurs", "Sher (Lions)", "Hathi (Elephants)", "Sharks"], 0],
    en: ["Which large animals were shown in the film Jurassic Park?", ["Dinosaurs", "Lions", "Elephants", "Sharks"], 0] },
  { cat: "Films", diff: "Darmiyana",
    ur: ["The Legend of Maula Jatt kis saal release hui thi?", ["2019", "2020", "2024", "2022"], 3],
    en: ["In which year was The Legend of Maula Jatt released?", ["2019", "2020", "2024", "2022"], 3] },
  { cat: "Films", diff: "Mushkil",
    ur: ["Film Mughal-e-Azam ke director kon thay?", ["Raj Kapoor", "K. Asif", "Mehboob Khan", "Guru Dutt"], 1],
    en: ["Who directed the film Mughal-e-Azam?", ["Raj Kapoor", "K. Asif", "Mehboob Khan", "Guru Dutt"], 1] },
  { cat: "Films", diff: "Mushkil",
    ur: ["Cannes Film Festival kis mulk mein hota hai?", ["Spain", "Germany", "France", "Italy"], 2],
    en: ["In which country is the Cannes Film Festival held?", ["Spain", "Germany", "France", "Italy"], 2] },
  { cat: "History", diff: "Asaan",
    ur: ["Pakistan kab azad hua tha?", ["23 March 1940", "14 August 1948", "14 August 1947", "15 August 1947"], 2],
    en: ["When did Pakistan become independent?", ["23 March 1940", "14 August 1948", "14 August 1947", "15 August 1947"], 2] },
  { cat: "History", diff: "Asaan",
    ur: ["Dusri Jang-e-Azeem (World War II) kis saal khatam hui thi?", ["1950", "1945", "1943", "1947"], 1],
    en: ["In which year did World War II end?", ["1950", "1945", "1943", "1947"], 1] },
  { cat: "History", diff: "Darmiyana",
    ur: ["Khala (space) mein janay wala pehla insan kon tha?", ["Neil Armstrong", "Buzz Aldrin", "Alan Shepard", "Yuri Gagarin"], 3],
    en: ["Who was the first person to go into space?", ["Neil Armstrong", "Buzz Aldrin", "Alan Shepard", "Yuri Gagarin"], 3] },
  { cat: "History", diff: "Asaan",
    ur: ["Quaid-e-Azam ka asal naam kya tha?", ["Muhammad Ali Jinnah", "Liaquat Ali Khan", "Allama Iqbal", "Fatima Jinnah"], 0],
    en: ["What was Quaid-e-Azam's real name?", ["Muhammad Ali Jinnah", "Liaquat Ali Khan", "Allama Iqbal", "Fatima Jinnah"], 0] },
  { cat: "History", diff: "Mushkil",
    ur: ["Maghribi Roman Empire kis saal khatam hua tha?", ["1453 AD", "476 AD", "395 AD", "800 AD"], 1],
    en: ["In which year did the Western Roman Empire fall?", ["1453 AD", "476 AD", "395 AD", "800 AD"], 1] },
  { cat: "History", diff: "Darmiyana",
    ur: ["Printing press ka mojad (inventor) kon mana jata hai?", ["Thomas Edison", "Isaac Newton", "Alexander Graham Bell", "Johannes Gutenberg"], 3],
    en: ["Who is credited with inventing the printing press?", ["Thomas Edison", "Isaac Newton", "Alexander Graham Bell", "Johannes Gutenberg"], 3] },
  { cat: "History", diff: "Asaan",
    ur: ["Taj Mahal kis sheher mein hai?", ["Agra", "Delhi", "Jaipur", "Lucknow"], 0],
    en: ["In which city is the Taj Mahal?", ["Agra", "Delhi", "Jaipur", "Lucknow"], 0] },
  { cat: "History", diff: "Mushkil",
    ur: ["Berlin Wall kis saal giri thi?", ["1991", "1995", "1989", "1979"], 2],
    en: ["In which year did the Berlin Wall fall?", ["1991", "1995", "1989", "1979"], 2] },
  { cat: "History", diff: "Darmiyana",
    ur: ["Qadeem Misr (ancient Egypt) ki likhai ko kya kehte thay?", ["Latin", "Sanskrit", "Greek", "Hieroglyphs"], 3],
    en: ["What was the writing of ancient Egypt called?", ["Latin", "Sanskrit", "Greek", "Hieroglyphs"], 3] },
  { cat: "History", diff: "Darmiyana",
    ur: ["Christopher Columbus ne America ka mashhoor safar kis saal kiya tha?", ["1492", "1500", "1450", "1520"], 0],
    en: ["In which year did Christopher Columbus make his famous voyage to America?", ["1492", "1500", "1450", "1520"], 0] },
  { cat: "History", diff: "Asaan",
    ur: ["Great Wall kis mulk mein hai?", ["Korea", "Mongolia", "China", "Japan"], 2],
    en: ["In which country is the Great Wall?", ["Korea", "Mongolia", "China", "Japan"], 2] },
  { cat: "History", diff: "Darmiyana",
    ur: ["Pehli Jang-e-Azeem (World War I) kis saal shuru hui thi?", ["1920", "1914", "1910", "1918"], 1],
    en: ["In which year did World War I start?", ["1920", "1914", "1910", "1918"], 1] },
  { cat: "History", diff: "Darmiyana",
    ur: ["Insan pehli dafa chand par kis saal utra tha?", ["1969", "1965", "1972", "1975"], 0],
    en: ["In which year did humans first land on the Moon?", ["1969", "1965", "1972", "1975"], 0] },
  { cat: "History", diff: "Mushkil",
    ur: ["Usmani Saltanat (Ottoman Empire) ka darul hukumat konsa sheher tha?", ["Ankara", "Baghdad", "Cairo", "Constantinople (Istanbul)"], 3],
    en: ["What was the capital of the Ottoman Empire?", ["Ankara", "Baghdad", "Cairo", "Constantinople (Istanbul)"], 3] },
  { cat: "History", diff: "Mushkil",
    ur: ["Magna Carta kis saal sign hua tha?", ["1500", "1215", "1066", "1348"], 1],
    en: ["In which year was Magna Carta signed?", ["1500", "1215", "1066", "1348"], 1] },
  { cat: "History", diff: "Mushkil",
    ur: ["Mohenjo-daro kis soobay mein waqay hai?", ["Khyber Pakhtunkhwa", "Balochistan", "Sindh", "Punjab"], 2],
    en: ["In which province is Mohenjo-daro located?", ["Khyber Pakhtunkhwa", "Balochistan", "Sindh", "Punjab"], 2] },
  { cat: "Science", diff: "Asaan",
    ur: ["Pani ka chemical formula kya hai?", ["O2", "NaCl", "H2O", "CO2"], 2],
    en: ["What is the chemical formula of water?", ["O2", "NaCl", "H2O", "CO2"], 2] },
  { cat: "Science", diff: "Asaan",
    ur: ["Sooraj kya hai?", ["Ek dumdar sitara (comet)", "Ek sitara (star)", "Ek sayyara (planet)", "Ek chand (moon)"], 1],
    en: ["What is the Sun?", ["A comet", "A star", "A planet", "A moon"], 1] },
  { cat: "Science", diff: "Darmiyana",
    ur: ["Kashish-e-saqal (gravity) ke qawaneen kis scientist ne diye thay?", ["Albert Einstein", "Charles Darwin", "Louis Pasteur", "Isaac Newton"], 3],
    en: ["Which scientist gave the laws of gravity?", ["Albert Einstein", "Charles Darwin", "Louis Pasteur", "Isaac Newton"], 3] },
  { cat: "Science", diff: "Asaan",
    ur: ["Podon ke khana banane ke amal ko kya kehte hain?", ["Photosynthesis", "Respiration", "Digestion", "Evaporation"], 0],
    en: ["What is the process by which plants make food called?", ["Photosynthesis", "Respiration", "Digestion", "Evaporation"], 0] },
  { cat: "Science", diff: "Mushkil",
    ur: ["Roshni ki raftaar takreeban kitni hai?", ["1,000,000 km per second", "300,000 km per second", "150,000 km per second", "30,000 km per second"], 1],
    en: ["About how fast does light travel?", ["1,000,000 km per second", "300,000 km per second", "150,000 km per second", "30,000 km per second"], 1] },
  { cat: "Science", diff: "Darmiyana",
    ur: ["Ek baligh insan ke jism mein kitni haddiyan hoti hain?", ["186", "226", "256", "206"], 3],
    en: ["How many bones are there in an adult human body?", ["186", "226", "256", "206"], 3] },
  { cat: "Science", diff: "Asaan",
    ur: ["Sooraj ke sab se qareeb sayyara (planet) konsa hai?", ["Mercury (Utarid)", "Venus (Zuhra)", "Mars (Mareekh)", "Earth (Zameen)"], 0],
    en: ["Which planet is closest to the Sun?", ["Mercury", "Venus", "Mars", "Earth"], 0] },
  { cat: "Science", diff: "Mushkil",
    ur: ["DNA ka full form kya hai?", ["Deoxyribose nucleic atom", "Dual nucleic acid", "Deoxyribonucleic acid", "Diribonucleic acid"], 2],
    en: ["What does DNA stand for?", ["Deoxyribose nucleic atom", "Dual nucleic acid", "Deoxyribonucleic acid", "Diribonucleic acid"], 2] },
  { cat: "Science", diff: "Darmiyana",
    ur: ["Samandar ki satah par pani kitne degree Celsius par ubalta hai?", ["80 degree", "90 degree", "120 degree", "100 degree"], 3],
    en: ["At what temperature Celsius does water boil at sea level?", ["80 degrees", "90 degrees", "120 degrees", "100 degrees"], 3] },
  { cat: "Science", diff: "Asaan",
    ur: ["Saans lene ke liye insan ko konsi gas chahiye hoti hai?", ["Oxygen", "Carbon dioxide", "Nitrogen", "Helium"], 0],
    en: ["Which gas do humans need for breathing?", ["Oxygen", "Carbon dioxide", "Nitrogen", "Helium"], 0] },
  { cat: "Science", diff: "Mushkil",
    ur: ["Cell ka powerhouse kisay kaha jata hai?", ["Ribosome", "Golgi body", "Mitochondria", "Nucleus"], 2],
    en: ["Which part is called the powerhouse of the cell?", ["Ribosome", "Golgi body", "Mitochondria", "Nucleus"], 2] },
  { cat: "Science", diff: "Darmiyana",
    ur: ["Nizam-e-shamsi ka sab se bara sayyara konsa hai?", ["Earth (Zameen)", "Jupiter (Mushtari)", "Saturn (Zuhal)", "Neptune"], 1],
    en: ["Which is the largest planet in the solar system?", ["Earth", "Jupiter", "Saturn", "Neptune"], 1] },
  { cat: "Science", diff: "Asaan",
    ur: ["Magnet ke kitne poles hote hain?", ["2", "1", "3", "4"], 0],
    en: ["How many poles does a magnet have?", ["2", "1", "3", "4"], 0] },
  { cat: "Science", diff: "Darmiyana",
    ur: ["Lohe (iron) ka chemical symbol kya hai?", ["Ir", "In", "F", "Fe"], 3],
    en: ["What is the chemical symbol for iron?", ["Ir", "In", "F", "Fe"], 3] },
  { cat: "Science", diff: "Mushkil",
    ur: ["Nazriya-e-irtaqa (theory of evolution) kis scientist ne diya tha?", ["Niels Bohr", "Charles Darwin", "Isaac Newton", "Gregor Mendel"], 1],
    en: ["Which scientist gave the theory of evolution?", ["Niels Bohr", "Charles Darwin", "Isaac Newton", "Gregor Mendel"], 1] },
  { cat: "Science", diff: "Mushkil",
    ur: ["Neutral pH ki value kitni hoti hai?", ["14", "1", "7", "0"], 2],
    en: ["What is the value of neutral pH?", ["14", "1", "7", "0"], 2] },
  { cat: "Pakistan", diff: "Asaan",
    ur: ["Pakistan ka darul hukumat konsa sheher hai?", ["Lahore", "Peshawar", "Islamabad", "Karachi"], 2],
    en: ["What is the capital city of Pakistan?", ["Lahore", "Peshawar", "Islamabad", "Karachi"], 2] },
  { cat: "Pakistan", diff: "Asaan",
    ur: ["Pakistan ki qaumi zuban konsi hai?", ["Pashto", "Urdu", "Punjabi", "Sindhi"], 1],
    en: ["What is the national language of Pakistan?", ["Pashto", "Urdu", "Punjabi", "Sindhi"], 1] },
  { cat: "Pakistan", diff: "Darmiyana",
    ur: ["Raqbay ke lehaz se Pakistan ka sab se bara sooba konsa hai?", ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan"], 3],
    en: ["Which is Pakistan's largest province by area?", ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan"], 3] },
  { cat: "Pakistan", diff: "Darmiyana",
    ur: ["Pakistan ke qaumi taranay ke shair kon thay?", ["Hafiz Jalandhari", "Allama Iqbal", "Faiz Ahmed Faiz", "Ahmed Faraz"], 0],
    en: ["Who wrote Pakistan's national anthem?", ["Hafiz Jalandhari", "Allama Iqbal", "Faiz Ahmed Faiz", "Ahmed Faraz"], 0] },
  { cat: "Pakistan", diff: "Mushkil",
    ur: ["Pakistan ki sab se unchi choti konsi hai?", ["Broad Peak", "K2", "Nanga Parbat", "Rakaposhi"], 1],
    en: ["Which is the highest peak in Pakistan?", ["Broad Peak", "K2", "Nanga Parbat", "Rakaposhi"], 1] },
  { cat: "Pakistan", diff: "Darmiyana",
    ur: ["Pakistan ka sab se lamba darya konsa hai?", ["Jhelum", "Chenab", "Ravi", "Darya-e-Sindh (Indus)"], 3],
    en: ["Which is the longest river in Pakistan?", ["Jhelum", "Chenab", "Ravi", "Indus"], 3] },
  { cat: "Pakistan", diff: "Asaan",
    ur: ["Pakistan ki currency ka naam kya hai?", ["Rupee (Rupiya)", "Taka", "Dinar", "Riyal"], 0],
    en: ["What is the currency of Pakistan?", ["Rupee", "Taka", "Dinar", "Riyal"], 0] },
  { cat: "Pakistan", diff: "Mushkil",
    ur: ["Pakistan ke pehle Wazir-e-Azam kon thay?", ["Ayub Khan", "Zulfikar Ali Bhutto", "Liaquat Ali Khan", "Muhammad Ali Jinnah"], 2],
    en: ["Who was Pakistan's first Prime Minister?", ["Ayub Khan", "Zulfikar Ali Bhutto", "Liaquat Ali Khan", "Muhammad Ali Jinnah"], 2] },
  { cat: "Pakistan", diff: "Mushkil",
    ur: ["Badshahi Masjid kis Mughal badshah ne banwayi thi?", ["Akbar", "Shah Jahan", "Jahangir", "Aurangzeb"], 3],
    en: ["Which Mughal emperor built the Badshahi Mosque?", ["Akbar", "Shah Jahan", "Jahangir", "Aurangzeb"], 3] },
  { cat: "Pakistan", diff: "Asaan",
    ur: ["Pakistan ka qaumi janwar konsa hai?", ["Markhor", "Sher (Lion)", "Hiran (Deer)", "Ibex"], 0],
    en: ["What is Pakistan's national animal?", ["Markhor", "Lion", "Deer", "Ibex"], 0] },
  { cat: "Pakistan", diff: "Mushkil",
    ur: ["Pakistan ka pehla darul hukumat konsa sheher tha?", ["Islamabad", "Rawalpindi", "Karachi", "Lahore"], 2],
    en: ["Which city was Pakistan's first capital?", ["Islamabad", "Rawalpindi", "Karachi", "Lahore"], 2] },
  { cat: "Pakistan", diff: "Darmiyana",
    ur: ["Pakistan mein kul kitne soobay hain?", ["6", "4", "3", "5"], 1],
    en: ["How many provinces are there in Pakistan?", ["6", "4", "3", "5"], 1] },
  { cat: "Pakistan", diff: "Asaan",
    ur: ["Pakistan ke parcham (flag) ke rang konsay hain?", ["Hara aur safed", "Hara aur peela", "Neela aur safed", "Hara aur neela"], 0],
    en: ["What are the colours of Pakistan's flag?", ["Green and white", "Green and yellow", "Blue and white", "Green and blue"], 0] },
  { cat: "Pakistan", diff: "Darmiyana",
    ur: ["Minar-e-Pakistan kis sheher mein hai?", ["Karachi", "Multan", "Faisalabad", "Lahore"], 3],
    en: ["In which city is Minar-e-Pakistan?", ["Karachi", "Multan", "Faisalabad", "Lahore"], 3] },
  { cat: "Pakistan", diff: "Mushkil",
    ur: ["K2 ki unchai takreeban kitni hai?", ["8,051 metre", "8,611 metre", "8,848 metre", "8,126 metre"], 1],
    en: ["About how high is K2?", ["8,051 metres", "8,611 metres", "8,848 metres", "8,126 metres"], 1] },
  { cat: "Pakistan", diff: "Darmiyana",
    ur: ["Gwadar kis soobay mein hai?", ["Punjab", "Khyber Pakhtunkhwa", "Balochistan", "Sindh"], 2],
    en: ["In which province is Gwadar?", ["Punjab", "Khyber Pakhtunkhwa", "Balochistan", "Sindh"], 2] },
  { cat: "Animals", diff: "Asaan",
    ur: ["Zameen par sab se bara janwar konsa hai?", ["Daryai ghora (hippopotamus)", "Zarafa (giraffe)", "African hathi (elephant)", "Genda (rhinoceros)"], 2],
    en: ["Which is the largest land animal?", ["Hippopotamus", "Giraffe", "African elephant", "Rhinoceros"], 2] },
  { cat: "Animals", diff: "Asaan",
    ur: ["Zameen par sab se tez daurne wala janwar konsa hai?", ["Tendua (leopard)", "Cheetah", "Sher (lion)", "Ghora (horse)"], 1],
    en: ["Which is the fastest land animal?", ["Leopard", "Cheetah", "Lion", "Horse"], 1] },
  { cat: "Animals", diff: "Darmiyana",
    ur: ["Woh konsa mammal hai jo ur sakta hai?", ["Ullu (owl)", "Penguin", "Uqaab (eagle)", "Chamgadar (bat)"], 3],
    en: ["Which mammal can fly?", ["Owl", "Penguin", "Eagle", "Bat"], 3] },
  { cat: "Animals", diff: "Asaan",
    ur: ["Kuttay ke bachay ko angrezi mein kya kehte hain?", ["Puppy", "Kitten", "Cub", "Calf"], 0],
    en: ["What is a baby dog called in English?", ["Puppy", "Kitten", "Cub", "Calf"], 0] },
  { cat: "Animals", diff: "Mushkil",
    ur: ["Octopus ke kitne dil hote hain?", ["4", "3", "1", "2"], 1],
    en: ["How many hearts does an octopus have?", ["4", "3", "1", "2"], 1] },
  { cat: "Animals", diff: "Asaan",
    ur: ["In mein se konsa parinda ur nahi sakta?", ["Uqaab (eagle)", "Chirya (sparrow)", "Kabootar (pigeon)", "Penguin"], 3],
    en: ["Which of these birds cannot fly?", ["Eagle", "Sparrow", "Pigeon", "Penguin"], 3] },
  { cat: "Animals", diff: "Darmiyana",
    ur: ["Gaaye ke bachay ko angrezi mein kya kehte hain?", ["Calf", "Puppy", "Kid", "Lamb"], 0],
    en: ["What is a baby cow called in English?", ["Calf", "Puppy", "Kid", "Lamb"], 0] },
  { cat: "Animals", diff: "Mushkil",
    ur: ["Duniya ka sab se bara janwar konsa hai?", ["Shark", "Zarafa (giraffe)", "Blue whale", "African hathi (elephant)"], 2],
    en: ["Which is the largest animal in the world?", ["Shark", "Giraffe", "Blue whale", "African elephant"], 2] },
  { cat: "Animals", diff: "Darmiyana",
    ur: ["Makri (spider) ki kitni tangain hoti hain?", ["6", "10", "4", "8"], 3],
    en: ["How many legs does a spider have?", ["6", "10", "4", "8"], 3] },
  { cat: "Animals", diff: "Asaan",
    ur: ["Jangal ka badshah kis janwar ko kaha jata hai?", ["Sher (lion)", "Bagh (tiger)", "Hathi (elephant)", "Reechh (bear)"], 0],
    en: ["Which animal is called the king of the jungle?", ["Lion", "Tiger", "Elephant", "Bear"], 0] },
  { cat: "Animals", diff: "Mushkil",
    ur: ["Oont (camel) ke kohan (hump) mein kya store hota hai?", ["Khana (food)", "Hawa (air)", "Charbi (fat)", "Pani (water)"], 2],
    en: ["What is stored in a camel's hump?", ["Food", "Air", "Fat", "Water"], 2] },
  { cat: "Animals", diff: "Darmiyana",
    ur: ["Mendak (frog) ke bachay ko kya kehte hain?", ["Chick", "Tadpole", "Cub", "Puppy"], 1],
    en: ["What is a baby frog called?", ["Chick", "Tadpole", "Cub", "Puppy"], 1] },
  { cat: "Animals", diff: "Asaan",
    ur: ["Shehad ki makkhi (bee) kya banati hai?", ["Shehad (honey)", "Doodh (milk)", "Resham (silk)", "Oon (wool)"], 0],
    en: ["What does a bee make?", ["Honey", "Milk", "Silk", "Wool"], 0] },
  { cat: "Animals", diff: "Mushkil",
    ur: ["Zarafa (giraffe) ki gardan mein kitni haddiyan (vertebrae) hoti hain?", ["5", "10", "14", "7"], 3],
    en: ["How many neck vertebrae does a giraffe have?", ["5", "10", "14", "7"], 3] },
  { cat: "Animals", diff: "Mushkil",
    ur: ["In mein se konsa mammal anday deta hai?", ["Kangaroo", "Platypus", "Chamgadar (bat)", "Whale"], 1],
    en: ["Which of these mammals lays eggs?", ["Kangaroo", "Platypus", "Bat", "Whale"], 1] },
  { cat: "Animals", diff: "Darmiyana",
    ur: ["Panda ki sab se pasandeeda khurak kya hai?", ["Machli (fish)", "Ghaas (grass)", "Baans (bamboo)", "Gosht (meat)"], 2],
    en: ["What is a panda's favourite food?", ["Fish", "Grass", "Bamboo", "Meat"], 2] },
];


// Seedable RNG (mulberry32) — same seed = same set/order, different seed = different.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return Math.floor(seed) >>> 0;
  if (typeof seed === 'string' && seed.length) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

const isAll = (v) =>
  v == null || v === '' || v === 'All' || v === 'all' || v === 'Mix' || v === 'mix' || v === 'Sab';

// pickQuizQuestions({ lang, category, difficulty, count, seed })
//   lang: 'ur' | 'en' | 'mix'  (mix alternates per question, random start)
//   category / difficulty: exact value, or null/'All' for no filter.
//     If the filtered pool is too small, fills from category-only,
//     then difficulty-only, then the rest of the bank — never repeats.
//   count: kitne sawal (default 10)
//   seed: number — same seed par same set/order, alag seed par alag.
// Returns: array of [question, options, answerIndex, langTag]
//   options shuffled hain aur answerIndex usi hisab se remapped hai.
//   langTag 'ur' ya 'en' batata hai ke ye sawal kis zuban mein hai.
export function pickQuizQuestions(opts = {}) {
  const { lang = 'ur', category = null, difficulty = null, count = 10, seed } = opts || {};
  const rng = mulberry32(hashSeed(seed));
  const want = Math.max(0, Math.min(Math.floor(count) || 0, QUIZ_BANK.length));
  if (!want) return [];

  const catOk = (q) => isAll(category) || q.cat === category;
  const diffOk = (q) => isAll(difficulty) || q.diff === difficulty;

  const tiers = [
    QUIZ_BANK.filter((q) => catOk(q) && diffOk(q)),
    QUIZ_BANK.filter((q) => catOk(q) && !diffOk(q)),
    QUIZ_BANK.filter((q) => !catOk(q) && diffOk(q)),
    QUIZ_BANK.filter((q) => !catOk(q) && !diffOk(q)),
  ];

  const picked = [];
  const seen = new Set();
  for (const tier of tiers) {
    for (const q of shuffled(tier, rng)) {
      if (picked.length >= want) break;
      if (seen.has(q)) continue;
      seen.add(q);
      picked.push(q);
    }
    if (picked.length >= want) break;
  }

  // Mix: random start, phir har sawal par zuban badal jati hai
  // (count >= 2 ho to dono zubanein lazmi aati hain).
  let mixLang = rng() < 0.5 ? 'ur' : 'en';

  return picked.map((q) => {
    let useLang;
    if (lang === 'en') useLang = 'en';
    else if (lang === 'mix') {
      useLang = mixLang;
      mixLang = mixLang === 'ur' ? 'en' : 'ur';
    } else useLang = 'ur';

    const entry = useLang === 'en' ? q.en : q.ur;
    const question = entry[0];
    const options = entry[1];
    const answerIndex = entry[2];

    const order = shuffled([0, 1, 2, 3], rng);
    const newOptions = order.map((idx) => options[idx]);
    const newAnswer = order.indexOf(answerIndex);
    return [question, newOptions, newAnswer, useLang];
  });
}

export default QUIZ_BANK;
