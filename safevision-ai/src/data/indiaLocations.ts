// ============================================================
// SafeVision AI — India Location Data (State → District → City)
// ============================================================

export interface LocationData {
  [state: string]: {
    [district: string]: string[];
  };
}

export const indiaLocations: LocationData = {
  "Andhra Pradesh": {
    "Anantapur": ["Anantapur", "Dharmavaram", "Hindupur", "Guntakal", "Tadpatri"],
    "Chittoor": ["Chittoor", "Tirupati", "Madanapalle", "Srikalahasti", "Puttur"],
    "East Godavari": ["Kakinada", "Rajahmundry", "Amalapuram", "Samalkot", "Peddapuram"],
    "Guntur": ["Guntur", "Tenali", "Mangalagiri", "Narasaraopet", "Bapatla"],
    "Krishna": ["Vijayawada", "Machilipatnam", "Gudivada", "Nuzvid", "Jaggayyapeta"],
    "Kurnool": ["Kurnool", "Nandyal", "Adoni", "Yemmiganur", "Atmakur"],
    "Nellore": ["Nellore", "Gudur", "Kavali", "Atmakur", "Venkatagiri"],
    "Prakasam": ["Ongole", "Markapur", "Chirala", "Kandukur", "Darsi"],
    "Srikakulam": ["Srikakulam", "Palasa", "Amadalavalasa", "Rajam", "Narasannapeta"],
    "Visakhapatnam": ["Visakhapatnam", "Vizianagaram", "Narsipatnam", "Anakapalli", "Bheemunipatnam"],
    "West Godavari": ["Eluru", "Bhimavaram", "Tadepalligudem", "Narsapur", "Tanuku"],
    "YSR Kadapa": ["Kadapa", "Proddatur", "Rajampet", "Mydukur", "Badvel"],
  },
  "Arunachal Pradesh": {
    "Itanagar Capital Complex": ["Itanagar", "Naharlagun", "Banderdewa"],
    "Tawang": ["Tawang", "Jang", "Lumla"],
    "Papum Pare": ["Yupia", "Doimukh", "Balijan"],
  },
  "Assam": {
    "Kamrup Metropolitan": ["Guwahati", "Dispur", "North Guwahati", "Amingaon"],
    "Nagaon": ["Nagaon", "Hojai", "Lanka", "Dhing"],
    "Dibrugarh": ["Dibrugarh", "Naharkatia", "Moran", "Duliajan"],
    "Jorhat": ["Jorhat", "Titabor", "Mariani", "Teok"],
    "Sonitpur": ["Tezpur", "Rangapara", "Dhekiajuli", "Gohpur"],
    "Cachar": ["Silchar", "Lakhipur", "Karimganj"],
  },
  "Bihar": {
    "Patna": ["Patna", "Danapur", "Phulwari Sharif", "Khagaul", "Bikram"],
    "Gaya": ["Gaya", "Bodh Gaya", "Sherghati", "Tekari", "Fatehpur"],
    "Muzaffarpur": ["Muzaffarpur", "Sitamarhi", "Sheohar", "Motihari"],
    "Bhagalpur": ["Bhagalpur", "Naugachhia", "Kahalgaon", "Sultanganj"],
    "Nalanda": ["Bihar Sharif", "Rajgir", "Hilsa", "Nalanda"],
    "Vaishali": ["Hajipur", "Mahua", "Raghopur", "Jandaha"],
  },
  "Chhattisgarh": {
    "Raipur": ["Raipur", "Durg", "Bhilai", "Rajnandgaon", "Korba"],
    "Bilaspur": ["Bilaspur", "Korba", "Janjgir", "Champa"],
    "Bastar": ["Jagdalpur", "Kondagaon", "Dantewada", "Sukma"],
  },
  "Delhi": {
    "Central Delhi": ["Connaught Place", "Karol Bagh", "Rajender Nagar", "Paharganj"],
    "New Delhi": ["Chanakyapuri", "Lodi Colony", "Sarojini Nagar", "RK Puram"],
    "North Delhi": ["Civil Lines", "Model Town", "GTB Nagar", "Sadar Bazaar"],
    "South Delhi": ["Hauz Khas", "Saket", "Mehrauli", "Greater Kailash", "Malviya Nagar"],
    "East Delhi": ["Preet Vihar", "Laxmi Nagar", "Mayur Vihar", "Patparganj"],
    "West Delhi": ["Janakpuri", "Rajouri Garden", "Dwarka", "Palam"],
    "North East Delhi": ["Seelampur", "Jafrabad", "Mustafabad"],
    "North West Delhi": ["Rohini", "Pitampura", "Shalimar Bagh", "Wazirpur"],
    "South East Delhi": ["Defence Colony", "Lajpat Nagar", "Kalkaji", "Okhla"],
    "South West Delhi": ["Vasant Kunj", "Vasant Vihar", "Najafgarh", "Kapashera"],
    "Shahdara": ["Shahdara", "Vivek Vihar", "Anand Vihar"],
  },
  "Goa": {
    "North Goa": ["Panaji", "Mapusa", "Bicholim", "Valpoi", "Pernem"],
    "South Goa": ["Margao", "Vasco da Gama", "Ponda", "Quepem", "Cuncolim"],
  },
  "Gujarat": {
    "Ahmedabad": ["Ahmedabad", "Gandhinagar", "Sanand", "Dholka", "Bavla"],
    "Surat": ["Surat", "Bardoli", "Kamrej", "Mandvi", "Olpad"],
    "Vadodara": ["Vadodara", "Dabhoi", "Padra", "Karjan", "Savli"],
    "Rajkot": ["Rajkot", "Morbi", "Wankaner", "Jetpur", "Gondal"],
    "Bhavnagar": ["Bhavnagar", "Palitana", "Botad", "Mahuva", "Sihor"],
    "Junagadh": ["Junagadh", "Veraval", "Porbandar", "Vanthali"],
    "Kutch": ["Bhuj", "Gandhidham", "Anjar", "Mandvi", "Mundra"],
  },
  "Haryana": {
    "Gurugram": ["Gurugram", "Sohna", "Pataudi", "Manesar", "Farrukhnagar"],
    "Faridabad": ["Faridabad", "Ballabgarh", "Palwal", "Hodal"],
    "Ambala": ["Ambala", "Panchkula", "Naraingarh", "Barara"],
    "Hisar": ["Hisar", "Hansi", "Fatehabad", "Tohana"],
    "Karnal": ["Karnal", "Panipat", "Sonipat", "Jind"],
    "Rohtak": ["Rohtak", "Jhajjar", "Bahadurgarh", "Beri"],
  },
  "Himachal Pradesh": {
    "Shimla": ["Shimla", "Solan", "Nahan", "Rampur"],
    "Kangra": ["Dharamshala", "Kangra", "Palampur", "Baijnath"],
    "Mandi": ["Mandi", "Sundernagar", "Jogindernagar"],
    "Kullu": ["Kullu", "Manali", "Bhuntar", "Banjar"],
  },
  "Jharkhand": {
    "Ranchi": ["Ranchi", "Hatia", "Namkum", "Ratu", "Kanke"],
    "Jamshedpur": ["Jamshedpur", "Gamharia", "Adityapur", "Jugsalai"],
    "Dhanbad": ["Dhanbad", "Jharia", "Sindri", "Katras"],
    "Bokaro": ["Bokaro", "Chas", "Phusro", "Bermo"],
  },
  "Karnataka": {
    "Bengaluru Urban": ["Bengaluru", "Yelahanka", "Whitefield", "Electronic City", "Koramangala"],
    "Bengaluru Rural": ["Nelamangala", "Devanahalli", "Doddaballapur", "Hosakote"],
    "Mysuru": ["Mysuru", "Nanjangud", "Hunsur", "T Narasipura"],
    "Mangaluru": ["Mangaluru", "Udupi", "Puttur", "Sullia", "Bantwal"],
    "Hubli-Dharwad": ["Hubli", "Dharwad", "Navalgund", "Kundgol"],
    "Belagavi": ["Belagavi", "Gokak", "Chikkodi", "Athani", "Raibag"],
    "Kalaburagi": ["Kalaburagi", "Aland", "Chincholi", "Sedam", "Afzalpur"],
    "Tumakuru": ["Tumakuru", "Tiptur", "Madhugiri", "Sira"],
    "Raichur": ["Raichur", "Sindhanur", "Manvi", "Devadurga"],
    "Hassan": ["Hassan", "Belur", "Arsikere", "Channarayapatna"],
  },
  "Kerala": {
    "Thiruvananthapuram": ["Thiruvananthapuram", "Neyyattinkara", "Nedumangad", "Attingal"],
    "Kochi": ["Kochi", "Aluva", "Angamaly", "Perumbavoor", "Kalady"],
    "Kozhikode": ["Kozhikode", "Vatakara", "Koyilandy", "Ramanattukara"],
    "Thrissur": ["Thrissur", "Chalakudy", "Kunnamkulam", "Irinjalakuda"],
    "Malappuram": ["Malappuram", "Manjeri", "Perinthalmanna", "Tirur"],
    "Kollam": ["Kollam", "Punalur", "Karunagappally", "Kottarakkara"],
    "Kannur": ["Kannur", "Thalassery", "Payyanur", "Mattanur"],
  },
  "Madhya Pradesh": {
    "Bhopal": ["Bhopal", "Sehore", "Vidisha", "Raisen"],
    "Indore": ["Indore", "Mhow", "Dewas", "Dhar", "Ujjain"],
    "Gwalior": ["Gwalior", "Morena", "Bhind", "Shivpuri"],
    "Jabalpur": ["Jabalpur", "Katni", "Narsinghpur", "Chhindwara"],
    "Sagar": ["Sagar", "Damoh", "Panna", "Chhatarpur"],
  },
  "Maharashtra": {
    "Mumbai City": ["Mumbai", "Colaba", "Dadar", "Bandra", "Andheri"],
    "Mumbai Suburban": ["Borivali", "Malad", "Goregaon", "Kandivali", "Jogeshwari"],
    "Pune": ["Pune", "Pimpri-Chinchwad", "Baramati", "Shirur", "Junnar"],
    "Nagpur": ["Nagpur", "Kamptee", "Hingna", "Katol", "Saoner"],
    "Thane": ["Thane", "Kalyan", "Dombivli", "Ulhasnagar", "Bhiwandi"],
    "Nashik": ["Nashik", "Malegaon", "Sinnar", "Igatpuri", "Manmad"],
    "Aurangabad": ["Aurangabad", "Jalna", "Parbhani", "Latur"],
    "Kolhapur": ["Kolhapur", "Sangli", "Miraj", "Ichalkaranji"],
    "Solapur": ["Solapur", "Pandharpur", "Barshi", "Karmala"],
    "Raigad": ["Alibag", "Panvel", "Pen", "Uran", "Karjat"],
  },
  "Manipur": {
    "Imphal East": ["Imphal", "Porompat", "Singjamei"],
    "Imphal West": ["Lamphelpat", "Nambol", "Mayang Imphal"],
    "Bishnupur": ["Bishnupur", "Moirang", "Kumbi"],
  },
  "Meghalaya": {
    "East Khasi Hills": ["Shillong", "Nongpoh", "Cherrapunji"],
    "West Garo Hills": ["Tura", "Phulbari", "Dadenggre"],
  },
  "Mizoram": {
    "Aizawl": ["Aizawl", "Durtlang", "Bawngkawn"],
    "Lunglei": ["Lunglei", "Hnahthial"],
  },
  "Nagaland": {
    "Kohima": ["Kohima", "Chiephobozou", "Tseminyu"],
    "Dimapur": ["Dimapur", "Chumukedima", "Medziphema"],
  },
  "Odisha": {
    "Bhubaneswar": ["Bhubaneswar", "Cuttack", "Puri", "Jatni"],
    "Khordha": ["Khordha", "Balugaon", "Banapur", "Chilika"],
    "Ganjam": ["Berhampur", "Gopalpur", "Chatrapur", "Aska"],
    "Sambalpur": ["Sambalpur", "Burla", "Kuchinda", "Bargarh"],
  },
  "Punjab": {
    "Amritsar": ["Amritsar", "Ajnala", "Baba Bakala", "Tarn Taran"],
    "Ludhiana": ["Ludhiana", "Khanna", "Jagraon", "Samrala"],
    "Jalandhar": ["Jalandhar", "Phagwara", "Nakodar", "Phillaur"],
    "Patiala": ["Patiala", "Rajpura", "Nabha", "Samana"],
    "Bathinda": ["Bathinda", "Rampura Phul", "Mansa", "Sardulgarh"],
    "Mohali": ["Mohali", "Kharar", "Derabassi", "Zirakpur"],
  },
  "Rajasthan": {
    "Jaipur": ["Jaipur", "Sanganer", "Amer", "Chomu", "Shahpura"],
    "Jodhpur": ["Jodhpur", "Phalodi", "Bilara", "Pipar City"],
    "Udaipur": ["Udaipur", "Rajsamand", "Nathdwara", "Salumbar"],
    "Kota": ["Kota", "Bundi", "Baran", "Jhalawar"],
    "Ajmer": ["Ajmer", "Beawar", "Kishangarh", "Pushkar"],
    "Bikaner": ["Bikaner", "Sri Ganganagar", "Hanumangarh", "Suratgarh"],
    "Alwar": ["Alwar", "Bhiwadi", "Tijara", "Rajgarh"],
  },
  "Sikkim": {
    "Gangtok": ["Gangtok", "Rangpo", "Singtam"],
    "Namchi": ["Namchi", "Jorethang", "Ravangla"],
  },
  "Tamil Nadu": {
    "Chennai": ["Chennai", "Tambaram", "Avadi", "Ambattur", "Madhavaram"],
    "Coimbatore": ["Coimbatore", "Tiruppur", "Pollachi", "Mettupalayam"],
    "Madurai": ["Madurai", "Melur", "Usilampatti", "Thirumangalam"],
    "Tiruchirappalli": ["Tiruchirappalli", "Srirangam", "Musiri", "Lalgudi"],
    "Salem": ["Salem", "Attur", "Mettur", "Omalur"],
    "Tirunelveli": ["Tirunelveli", "Palayamkottai", "Tenkasi", "Sankarankovil"],
    "Vellore": ["Vellore", "Ranipet", "Arcot", "Gudiyatham"],
    "Erode": ["Erode", "Bhavani", "Gobichettipalayam", "Sathyamangalam"],
    "Thanjavur": ["Thanjavur", "Kumbakonam", "Pattukkottai", "Peravurani"],
  },
  "Telangana": {
    "Hyderabad": ["Hyderabad", "Secunderabad", "Kukatpally", "Miyapur", "LB Nagar"],
    "Rangareddy": ["Shamshabad", "Ibrahimpatnam", "Chevella", "Medchal"],
    "Warangal": ["Warangal", "Hanamkonda", "Kazipet", "Jangaon"],
    "Nizamabad": ["Nizamabad", "Bodhan", "Armoor", "Kamareddy"],
    "Karimnagar": ["Karimnagar", "Jagtiyal", "Peddapalli", "Mancherial"],
  },
  "Tripura": {
    "Agartala": ["Agartala", "Udaipur", "Dharmanagar"],
    "West Tripura": ["Bishalgarh", "Mohanpur", "Teliamura"],
  },
  "Uttar Pradesh": {
    "Lucknow": ["Lucknow", "Bakshi Ka Talab", "Malihabad", "Mohanlalganj"],
    "Noida": ["Noida", "Greater Noida", "Dadri", "Jewar"],
    "Ghaziabad": ["Ghaziabad", "Modinagar", "Murad Nagar", "Hapur"],
    "Varanasi": ["Varanasi", "Ramnagar", "Sarnath", "Chandauli"],
    "Agra": ["Agra", "Fatehpur Sikri", "Firozabad", "Mainpuri"],
    "Kanpur": ["Kanpur", "Unnao", "Hamirpur", "Fatehpur"],
    "Prayagraj": ["Prayagraj", "Naini", "Phulpur", "Kaushambi"],
    "Meerut": ["Meerut", "Baghpat", "Muzaffarnagar", "Saharanpur"],
    "Gorakhpur": ["Gorakhpur", "Deoria", "Kushinagar", "Basti"],
    "Bareilly": ["Bareilly", "Shahjahanpur", "Pilibhit", "Budaun"],
  },
  "Uttarakhand": {
    "Dehradun": ["Dehradun", "Mussoorie", "Rishikesh", "Haridwar"],
    "Nainital": ["Nainital", "Haldwani", "Ramnagar", "Bhimtal"],
    "Almora": ["Almora", "Ranikhet", "Bageshwar"],
    "Udham Singh Nagar": ["Rudrapur", "Kashipur", "Bazpur", "Kichha"],
  },
  "West Bengal": {
    "Kolkata": ["Kolkata", "Salt Lake", "New Town", "Dum Dum", "Behala"],
    "Howrah": ["Howrah", "Uluberia", "Shibpur", "Domjur"],
    "North 24 Parganas": ["Barasat", "Barrackpore", "Dum Dum", "Bongaon"],
    "South 24 Parganas": ["Diamond Harbour", "Baruipur", "Canning", "Kakdwip"],
    "Hooghly": ["Chinsurah", "Chandannagar", "Bandel", "Serampore"],
    "Darjeeling": ["Darjeeling", "Siliguri", "Kurseong", "Kalimpong"],
    "Nadia": ["Krishnanagar", "Ranaghat", "Kalyani", "Nabadwip"],
    "Bardhaman": ["Bardhaman", "Durgapur", "Asansol", "Kulti"],
  },
};

// Helper functions
export function getStates(): string[] {
  return Object.keys(indiaLocations).sort();
}

export function getDistricts(state: string): string[] {
  return state && indiaLocations[state] ? Object.keys(indiaLocations[state]).sort() : [];
}

export function getCities(state: string, district: string): string[] {
  return state && district && indiaLocations[state]?.[district] ? indiaLocations[state][district] : [];
}
