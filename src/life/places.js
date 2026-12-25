// Real states, districts and competitions, as plain names. Every player, coach and club is invented.
// name | short | elite group (P is the plate) | standard of the senior side | shirt | trim | names | when it rains | four districts
export const STATES = `Jammu and Kashmir|JK|A|59|#1f6f5c|#f4f1de|kashmir|w|Srinagar, Jammu, Anantnag, Baramulla
Madhya Pradesh|MP|A|64|#0f4c81|#f2a900|hindi|m|Indore, Bhopal, Gwalior, Jabalpur
Vidarbha|VID|A|66|#13315c|#ffb703|marathi|m|Nagpur, Amravati, Akola, Chandrapur
Baroda|BRD|A|61|#8c1c13|#f0e2c4|gujarati|m|Vadodara, Anand, Bharuch, Chhota Udaipur
Uttar Pradesh|UP|A|62|#1d3f8a|#f77f00|hindi|m|Kanpur, Meerut, Lucknow, Agra
Puducherry|PDY|A|52|#5b2a86|#ffd23f|tamil|n|Puducherry, Karaikal, Mahe, Yanam
Goa|GOA|A|56|#0b7a75|#f6ae2d|konkan|m|North Goa, South Goa, Ponda, Margao
Bihar|BIH|A|53|#7b2d26|#f9dc5c|hindi|m|Patna, Gaya, Muzaffarpur, Bhagalpur
Karnataka|KAR|B|67|#b3001b|#ffd23f|kannada|m|Bengaluru, Mysuru, Hubballi, Mangaluru
Andhra|AND|B|61|#1565a9|#ffe066|telugu|m|Visakhapatnam, Guntur, Kadapa, Anantapur
Saurashtra|SAU|B|65|#0a3d62|#e58e26|gujarati|m|Rajkot, Jamnagar, Bhavnagar, Junagadh
Chhattisgarh|CG|B|56|#2d6a4f|#ffd166|hindi|m|Raipur, Bilaspur, Durg, Korba
Hyderabad|HYD|B|61|#3a3d98|#f4a259|telugu|m|Secunderabad, Charminar, Gachibowli, LB Nagar
Tripura|TRI|B|53|#a4243b|#f5e6ca|bengali|m|Agartala, Udaipur, Dharmanagar, Kailashahar
Punjab|PUN|B|64|#c1121f|#d9d9d9|punjabi|m|Mohali, Ludhiana, Amritsar, Patiala
Assam|ASM|B|54|#14654a|#ff9f1c|assamese|m|Guwahati, Dibrugarh, Silchar, Jorhat
Bengal|BEN|C|65|#0d3b66|#faf0ca|bengali|m|Kolkata, Howrah, Siliguri, Bardhaman
Jharkhand|JHA|C|61|#1b7f3b|#ffbe0b|hindi|m|Ranchi, Jamshedpur, Dhanbad, Bokaro
Maharashtra|MAH|C|62|#e85d04|#10163a|marathi|m|Pune, Nashik, Kolhapur, Solapur
Services|SER|C|58|#1d3557|#a8dadc|hindi|x|
Gujarat|GUJ|C|63|#005f73|#ee9b00|gujarati|m|Ahmedabad, Surat, Gandhinagar, Valsad
Kerala|KER|C|64|#0f6b3a|#ffd60a|malayalam|n|Thiruvananthapuram, Kochi, Kozhikode, Thrissur
Delhi|DEL|C|64|#1a2f8f|#e63946|delhi|m|South Delhi, East Delhi, West Delhi, North Delhi
Odisha|ODI|C|57|#006d77|#ffddd2|odia|m|Cuttack, Bhubaneswar, Sambalpur, Balasore
Uttarakhand|UTK|D|58|#285943|#fcbf49|hindi|m|Dehradun, Haridwar, Haldwani, Rudrapur
Mumbai|MUM|D|68|#12356e|#8ecae6|marathi|m|Dadar, Thane, Borivali, Navi Mumbai
Haryana|HAR|D|61|#006400|#f1c40f|punjabi|m|Rohtak, Gurugram, Hisar, Karnal
Railways|RLY|D|59|#7a0c2e|#e9ecef|hindi|x|
Rajasthan|RAJ|D|62|#d6336c|#ffe8a3|rajasthani|m|Jaipur, Jodhpur, Udaipur, Kota
Tamil Nadu|TN|D|66|#f2c200|#1b1b3a|tamil|n|Chennai, Coimbatore, Madurai, Salem
Himachal|HP|D|58|#2a6f97|#f8f9fa|hindi|w|Shimla, Dharamshala, Mandi, Solan
Chandigarh|CHD|D|58|#264653|#e9c46a|punjabi|m|Sector 16, Manimajra, Sector 26, Burail
Nagaland|NAG|P|46|#9d0208|#dee2e6|naga|m|Dimapur, Kohima, Mokokchung, Wokha
Manipur|MAN|P|45|#4a148c|#ffca3a|manipuri|m|Imphal, Thoubal, Bishnupur, Churachandpur
Meghalaya|MEG|P|47|#00695c|#ffe0b2|khasi|m|Shillong, Tura, Jowai, Nongpoh
Sikkim|SIK|P|45|#283593|#ef9a9a|nepali|m|Gangtok, Namchi, Rangpo, Gyalshing
Mizoram|MIZ|P|44|#ad1457|#e0f2f1|mizo|m|Aizawl, Lunglei, Champhai, Kolasib
Arunachal|ARU|P|43|#33691e|#fff59d|arunachali|m|Itanagar, Pasighat, Tawang, Ziro`.split('\n').map((l, id) => { const [n, code, g, q, c1, c2, names, rain, d] = l.split('|'); return { id, n, code, g, q: +q, c1, c2, ink: n === 'Tamil Nadu' ? '#10163a' : '#ffffff', names, rain, d: d ? d.split(', ') : [] } })
export const HOMES = STATES.filter(s => s.d.length)
export const IPL = [['Mumbai Indians', 25], ['Chennai Super Kings', 29], ['Kolkata Knight Riders', 16], ['Royal Challengers Bengaluru', 8], ['Delhi Capitals', 22], ['Rajasthan Royals', 28], ['Punjab Kings', 14], ['Sunrisers Hyderabad', 12], ['Gujarat Titans', 20], ['Lucknow Super Giants', 4]].map(([n, st], id) => ({ id, n, st }))
const w = s => s.split(' ')
const F = {
  hindi: [w('Aditya Akash Alok Anurag Ashwani Atul Deepanshu Gaurav Himanshu Karan Lokesh Manish Mohit Naman Nikhil Piyush Pulkit Rajat Ritik Sachit Saurabh Shivam Shubham Sumit Utkarsh Vaibhav Vikrant Yashwant'), w('Awasthi Bajpai Chaubey Dixit Dwivedi Gangwar Jaiswar Kashyap Kushwaha Maurya Mishra Nigam Pandey Pathak Rajput Rawat Saxena Shukla Srivastav Tiwari Tomar Tripathi Upadhyay Verma Yadav')],
  delhi: [w('Aarush Aman Ansh Arjit Bhavya Chirag Daksh Divij Gautam Harshit Jatin Kartik Kshitiz Lakshay Madhav Navneet Prateek Rohan Sahil Sarthak Tarun Tushar Udit Vansh Yatharth'), w('Ahuja Arora Bansal Bhalla Bisht Chauhan Dabas Dahiya Gahlot Garg Goel Gulati Kapoor Khurana Malhotra Mehra Negi Rana Sachdeva Sehrawat Sethi Solanki Suri Tokas Wadhwa')],
  marathi: [w('Ajinkesh Akshay Aniket Atharva Chinmay Digvijay Hrishikesh Kedar Mandar Mayuresh Nachiket Ninad Omkar Pratik Rohit Sanket Saurav Shreyas Siddhesh Soham Swapnil Tanmay Tejas Vedant Yash'), w('Bhosale Chavan Dalvi Deshmukh Gaikwad Gokhale Joglekar Kadam Kale Karnik Kulkarni Lad More Naik Parab Patil Pawar Phadke Rane Sawant Shinde Surve Tawde Thorat Wagh')],
  gujarati: [w('Bhargav Chintan Darshan Dhaval Harsh Hiren Jay Jignesh Kathan Ketan Krunal Maulik Mihir Nirav Parth Pratham Rushi Smit Tapan Umang Urvil Vatsal Vishv Yagnik'), w('Barot Bhatt Chudasama Dave Desai Gajjar Gohil Jadeja Jani Joshi Kothari Makwana Mankad Panchal Parmar Raval Rathod Shah Solanki Thakkar Trivedi Vaghela Vora Zala')],
  punjabi: [w('Amanjot Anmoldeep Armaan Baltej Daljit Fateh Gurbaaz Gurnoor Harjot Inder Jashan Jobanpreet Karanveer Lovepreet Manraj Navjot Param Prabhsimran Ramandeep Sahib Sehaj Sukhman Tegbir Uday Yuvraj'), w('Aulakh Bajwa Bhullar Brar Chahal Cheema Dhaliwal Dhillon Gill Grewal Hooda Kang Khaira Malik Mann Pannu Randhawa Sandhu Sangwan Sekhon Sidhu Sohal Toor Virk Warring')],
  bengali: [w('Abhirup Agniv Anish Anustup Arghya Arindam Ayan Debjit Dipanjan Indranil Kaushik Kingshuk Prasenjit Rishav Rittik Ronodeep Saptarshi Sayan Shirsho Sohom Soumik Subhadeep Sudip Tathagata Writam'), w('Adhikary Bagchi Banerjee Basak Bhowmick Biswas Chatterjee Dasgupta Debnath Dutta Ghosh Guha Kundu Majumdar Mitra Mondal Mukherjee Nandi Pal Roychowdhury Saha Samanta Sarkar Sen Sengupta')],
  kannada: [w('Abhilash Anirudh Aneesh Bharath Chethan Darshan Dheeraj Ganesh Hemanth Kiran Kishan Likith Manoj Nihal Nischal Pavan Praveen Rakshith Rohan Sharath Shashank Sujay Tejas Vidyadhar Yashas'), w('Acharya Bhandary Bhat Gowda Hegde Holla Kamath Karanth Kini Kulkarni Murthy Nagaraj Naik Pai Poojary Raju Rao Shanbhag Shetty Somanna Srinath Suvarna Urs Vasista Venkatesh')],
  tamil: [w('Ajith Aravind Arun Ashwath Bala Deepan Ganesh Gokul Hari Jegan Karthik Kavin Lokeshwar Mugilan Naveen Prabhu Pradosh Ragul Sanjay Saravana Shiv Silambu Surya Vignesh Yazh'), w('Anbalagan Balaji Chandran Dhanapal Elango Ganesan Iyer Jagadeesan Kannan Krishnan Kumaran Manikandan Muthu Narayanan Palani Raghavan Ramanathan Sankar Selvam Sivakumar Subramani Sundar Thangaraj Velan Viswanathan')],
  telugu: [w('Abhinav Anudeep Bhanu Charan Dinesh Girinath Harsha Jashwanth Karthikeya Koushik Manideep Nitin Pranav Rahul Revanth Rohit Sai Sandeep Shravan Srikar Tarak Teja Varun Venkat Yeshwant'), w('Bandaru Chowdary Dasari Gadde Goud Gunda Kancharla Kodali Kolla Konda Lingam Maddipati Naidu Nalluri Pasupuleti Penmatsa Rao Reddy Sunkara Tadepalli Tummala Varma Vemula Yalamanchili Yerra')],
  malayalam: [w('Abhijith Adarsh Akhil Ananthu Anoop Arjun Basil Bibin Fahad Gokul Jobin Jithin Midhun Nidheesh Rahul Rohan Sachin Salman Shoun Sijo Sreerag Vaisakh Varun Vinod Vishnu'), w('Babu Chacko Cherian George Jose Joseph Kurian Kurup Mathew Menon Mohanan Nair Nambiar Nedumangad Panicker Pillai Prasad Raj Rajeev Sasidharan Thomas Unnikrishnan Varghese Varma Warrier')],
  kashmir: [w('Aabid Aamir Adil Aqib Arif Basit Danish Fazil Hanan Imtiyaz Junaid Khalid Lone Mehran Mudasir Nasir Owais Rasikh Sahil Shahid Suhail Tahir Umar Waseem Zahoor'), w('Bhat Butt Dar Ganai Ganie Hajam Jamwal Khanday Kichloo Lone Magray Malla Manhas Mir Naik Parray Pathania Rather Reshi Sharma Shah Sheikh Sofi Wani Zargar')],
  rajasthani: [w('Abhijeet Ajay Bhawani Devendra Dhruv Gajendra Himmat Jaideep Kunal Kuldeep Lalit Mahendra Manvendra Narpat Pankaj Rajveer Ranveer Sahdev Shaktiman Suraj Tanveer Vikram Vinay Yash Yuvraj'), w('Bishnoi Bhati Chahar Charan Choudhary Deora Gehlot Gurjar Jangid Jhala Kachhwaha Khandelwal Mathur Meena Modi Paliwal Panwar Purohit Rathore Ranawat Saini Sankhla Shekhawat Sisodia Suthar')],
  odia: [w('Abhishek Alok Anurag Ashirbad Biplab Biswajit Debasish Gourav Jyoti Lagnajit Manas Pradeep Prayash Rajesh Rakesh Sambit Sandeep Sashikant Shantanu Soumya Subham Subhransu Sunil Swastik Tapas'), w('Barik Behera Biswal Das Jena Khatua Lenka Mahapatra Mallick Mishra Mohanty Mohapatra Nayak Panda Parida Patnaik Patra Pradhan Rath Rout Sahoo Samal Senapati Sethi Swain')],
  assamese: [w('Abhilekh Amlan Anupam Bhargab Bikash Chinmoy Denish Dhrubajyoti Gokul Hrishikesh Jitumoni Kunal Mrinmoy Nayanjyoti Nihar Parvez Pritam Rahul Riyan Rituraj Sibsankar Subham Sumit Swarupam Wasim'), w('Ahmed Baruah Bhuyan Bora Borah Chetia Das Deka Dutta Gogoi Handique Hazarika Kakati Kalita Konwar Lahkar Medhi Nath Pathak Phukan Rahman Rajkhowa Saikia Sarma Talukdar')],
  konkan: [w('Aaron Amogh Ashley Darshan Deepraj Eknath Felix Gaurish Heramb Ishaan Joel Kashyap Lakshay Mohit Nehal Nigel Rohan Samar Shubham Snehal Suyash Tunish Vijesh Vikas Yash'), w('Almeida Braganza Desai DSouza Fernandes Gaonkar Gawas Kamat Kauthankar Kerkar Mascarenhas Misal Naik Pandrekar Parab Pednekar Pinto Prabhudessai Raut Rebello Salgaonkar Sawant Shirodkar Tendolkar Verlekar')],
  naga: [w('Akavi Chopise Hokaito Imliwati Joshua Khrievi Lemtur Moakumzuk Nagaho Nzan Rongsen Sedezhalie Sentilong Tahmeed Temjen Toshi Vino Yugandhar Zhove'), w('Achumi Angami Ao Aier Chishi Jamir Kent Kikon Lotha Longkumer Mezhur Ozukum Rhakho Rupero Sema Shohe Sumi Tep Yepthomi Zhimomi')],
  manipuri: [w('Ajay Bikash Bishworjit Ghanashyam Homendro Johnson Kangabam Kishan Lamabam Nitesh Pheiroijam Prafullo Priyojit Rex Romario Ronald Sagatpam Thokchom Ulenyai Victor'), w('Haokip Karnajit Khangembam Konthoujam Laishram Langlonyamba Lairenlakpam Mayengbam Meitei Moirangthem Naorem Ningthoujam Potsangbam Rajkumar Sagolsem Singh Thangjam Tensubam Yumnam Zimik')],
  khasi: [w('Abhishek Akash Aryan Balkarstar Bamanbha Chengkam Dippu Jaskirat Kishan Larry Lakhan Nafees Nakul Punit Raj Ram Rohit Sanvert Swarajeet Wanlambok'), w('Bareh Diengdoh Khongwir Kharkongor Kharsati Kurkalang Lyngdoh Lyngwa Marak Mawlong Momin Nongkhlaw Nongrum Passah Pyngrope Ryntathiang Sangma Shullai Syiem Warjri')],
  nepali: [w('Anil Ashish Bibek Bijay Diwash Gurinder Kranthi Lee Mandup Nilesh Padam Palzor Pankaj Prajwal Robin Roshan Saurav Subash Sumit Tarun'), w('Bhutia Chettri Gurung Lama Lepcha Limboo Mangar Pradhan Prasad Rai Rawat Sharma Subba Sunar Tamang Tiwari Thapa Bhujel Dahal Ghimire')],
  mizo: [w('Akhil Armaan Bobby Denghlua Fela Hmar Jehu Joseph Kima Lalbiak Lalhmang Lalhruai Lalrem Mafela Mohit Parvez Remruat Sanga Vanlal Zuala'), w('Chhakchhuak Chhangte Colney Fanai Hauhnar Hnamte Khawlhring Lalrinawma Lianchhunga Pachuau Ralte Renthlei Royte Sailo Tochhawng Varte Vanlalruata Zadeng Zote Ralsun')],
  arunachali: [w('Akhilesh Bikash Chetan Deendyal Doria Kamsha Licha Nabam Nazeeb Neelam Sashi Surajit Tado Taba Techi Teli Tasso Tempol Yab Yorjum'), w('Abo Bui Doggo Ering Gamlin Jini Kamduk Lego Mibang Nabam Neri Nyori Obi Pertin Riba Rigia Sahani Tagin Tamin Yangfo')],
}
export const NAMES = F
/** Names that belong to somebody known. Found by checking every pair against the players in the game. */
export const TAKEN = new Set('Manish Pandey,Chirag Suri,Swapnil Patil,Sandeep Goud,Jay Shah,Rahul Shukla,Shivam Chaubey,Saurabh Tiwari,Anustup Majumdar,Arindam Ghosh,Kaushik Ghosh,Sudip Chatterjee,Ayan Ghosh,Prasenjit Das,Abhishek Das,Subhransu Senapati,Shantanu Mishra,Rajesh Mohanty,Swastik Samal,Abhishek Mallick,Denish Das,Rahul Hazarika,Pritam Das,Mrinmoy Dutta,Kunal Saikia,Hrishikesh Das,Darshan Misal,Amogh Desai,Heramb Parab,Vijesh Prabhudessai,Suyash Prabhudessai,Snehal Kauthankar,Deepraj Gaonkar,Eknath Kerkar,Hokaito Zhimomi,Imliwati Lemtur,Nagaho Chishi,Sedezhalie Rupero,Joshua Ozukum,Vino Zhimomi,Bishworjit Konthoujam,Rex Rajkumar,Johnson Singh,Priyojit Singh,Prafullo Singh,Bikash Singh,Ajay Singh,Dippu Sangma,Larry Sangma,Chengkam Sangma,Wanlambok Nongkhlaw,Lalhruai Ralte,Remruat Ralte,Bobby Zote,Techi Neri,Techi Doria,Kamsha Yangfo,Nabam Abo,Umar Mir,Sijo Joseph,Siddhesh Lad,Jay Gohil,Gurnoor Brar,Kunal Rathore,Gokul Sharma,Rohit Sharma,Shahid Mir,Basil Joseph,Fahad Babu,Akhil George,Arjun Nair,Rohit Rao,Rohan Kadam,Omkar Kadam,Tejas Patil,Vikas Yadav,Sachin Raj,Rahul Raj,Pavan Raju,Praveen Venkatesh,Sai Reddy,Mihir Joshi,Rohit Patil,Aman Arora,Gautam Mehra,Akshay Naik,Sunil Das,Ganesh Acharya,Manoj Nair,Arun Raj,Vignesh Sivakumar,Karthik Subramani'.split(','))
export const CLUBW = ['Gymkhana', 'Cricket Club', 'Colts', 'Sports Club', 'Union', 'Young Stars', 'Friends', 'Recreation Club', 'Cricketers', 'Academy']
/** Which names people have in a district. Most follow the state; a few places speak another language. */
const LOCAL = { Mahe: 'malayalam', Yanam: 'telugu', Jammu: 'punjabi', Secunderabad: 'telugu' }
export const namesIn = (st, di) => LOCAL[STATES[st].d[di]] || STATES[st].names
