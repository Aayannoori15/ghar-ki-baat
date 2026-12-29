"""Languages, on-screen words for the grandparent's page, and starter questions."""
from datetime import datetime, timedelta, timezone

INDIA = timezone(timedelta(hours=5, minutes=30))

# code: (name in its own script, name in English)
LANGUAGES = {
    "hi-IN": ("हिन्दी", "Hindi"), "en-IN": ("English", "English"), "bn-IN": ("বাংলা", "Bengali"),
    "gu-IN": ("ગુજરાતી", "Gujarati"), "kn-IN": ("ಕನ್ನಡ", "Kannada"), "ml-IN": ("മലയാളം", "Malayalam"),
    "mr-IN": ("मराठी", "Marathi"), "od-IN": ("ଓଡ଼ିଆ", "Odia"), "pa-IN": ("ਪੰਜਾਬੀ", "Punjabi"),
    "ta-IN": ("தமிழ்", "Tamil"), "te-IN": ("తెలుగు", "Telugu"),
}

# The app's name, in each language's own words for "talk of the home".
NAMES = {
    "hi-IN": "घर की बात", "bn-IN": "ঘরের কথা", "ta-IN": "வீட்டுப் பேச்சு", "te-IN": "ఇంటి ముచ్చట",
    "mr-IN": "घरची गोष्ट", "gu-IN": "ઘરની વાત", "kn-IN": "ಮನೆಯ ಮಾತು", "ml-IN": "വീട്ടുവർത്തമാനം",
    "pa-IN": "ਘਰ ਦੀ ਗੱਲ", "od-IN": "ଘରର କଥା", "en-IN": "Ghar Ki Baat",
}

_KEYS = ("listen", "speak", "done", "wait", "again", "finish", "retry",
         "my_day", "send", "more", "yes", "no", "chat")
_WORDS = {
    "hi-IN": ("सुनिए", "बोलिए", "हो गया", "एक पल…", "फिर से सुनिए", "बस, इतना ही", "फिर से कोशिश कीजिए",
              "मेरा दिन", "भेज दीजिए", "और बताइए",
              "हाँ, ठीक है", "नहीं", "बातचीत कीजिए"),
    "en-IN": ("Listen", "Speak", "I'm done", "One moment…", "Hear it again", "That's all", "Please try again",
              "My day", "Send", "Tell more",
              "Yes, that's fine", "No", "Just chat"),
    "bn-IN": ("শুনুন", "বলুন", "হয়ে গেছে", "এক মুহূর্ত…", "আবার শুনুন", "এটুকুই", "আবার চেষ্টা করুন",
              "আমার দিন", "পাঠিয়ে দিন", "আরও বলুন",
              "হ্যাঁ, ঠিক আছে", "না", "গল্প করুন"),
    "gu-IN": ("સાંભળો", "બોલો", "થઈ ગયું", "એક ક્ષણ…", "ફરી સાંભળો", "બસ, આટલું જ", "ફરી પ્રયત્ન કરો",
              "મારો દિવસ", "મોકલી દો", "વધુ કહો",
              "હા, ઠીક છે", "ના", "વાતચીત કરો"),
    "kn-IN": ("ಕೇಳಿ", "ಮಾತನಾಡಿ", "ಆಯಿತು", "ಒಂದು ಕ್ಷಣ…", "ಮತ್ತೆ ಕೇಳಿ", "ಇಷ್ಟೇ", "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
              "ನನ್ನ ದಿನ", "ಕಳುಹಿಸಿ", "ಇನ್ನೂ ಹೇಳಿ",
              "ಹೌದು, ಸರಿ", "ಬೇಡ", "ಮಾತುಕತೆ ಮಾಡಿ"),
    "ml-IN": ("കേൾക്കൂ", "സംസാരിക്കൂ", "കഴിഞ്ഞു", "ഒരു നിമിഷം…", "വീണ്ടും കേൾക്കൂ", "ഇത്രമാത്രം", "വീണ്ടും ശ്രമിക്കൂ",
              "എന്റെ ദിവസം", "അയയ്ക്കൂ", "കൂടുതൽ പറയൂ",
              "ശരി, സമ്മതം", "വേണ്ട", "സംഭാഷണം തുടങ്ങൂ"),
    "mr-IN": ("ऐका", "बोला", "झालं", "एक क्षण…", "पुन्हा ऐका", "बस, एवढंच", "पुन्हा प्रयत्न करा",
              "माझा दिवस", "पाठवा", "अजून सांगा",
              "हो, चालेल", "नको", "गप्पा मारा"),
    "od-IN": ("ଶୁଣନ୍ତୁ", "କୁହନ୍ତୁ", "ହୋଇଗଲା", "ଗୋଟିଏ ମୁହୂର୍ତ୍ତ…", "ପୁଣି ଶୁଣନ୍ତୁ", "ଏତିକି", "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ",
              "ମୋ ଦିନ", "ପଠାନ୍ତୁ", "ଆଉ କୁହନ୍ତୁ",
              "ହଁ, ଠିକ୍ ଅଛି", "ନା", "ଗପସପ କରନ୍ତୁ"),
    "pa-IN": ("ਸੁਣੋ", "ਬੋਲੋ", "ਹੋ ਗਿਆ", "ਇੱਕ ਪਲ…", "ਫਿਰ ਸੁਣੋ", "ਬੱਸ, ਇੰਨਾ ਹੀ", "ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ",
              "ਮੇਰਾ ਦਿਨ", "ਭੇਜ ਦਿਓ", "ਹੋਰ ਦੱਸੋ",
              "ਹਾਂ, ਠੀਕ ਹੈ", "ਨਹੀਂ", "ਗੱਲਬਾਤ ਕਰੋ"),
    "ta-IN": ("கேளுங்கள்", "பேசுங்கள்", "முடிந்தது", "ஒரு நிமிடம்…", "மீண்டும் கேளுங்கள்", "இவ்வளவுதான்", "மீண்டும் முயற்சிக்கவும்",
              "என் நாள்", "அனுப்புங்கள்", "மேலும் சொல்லுங்கள்",
              "ஆம், சரி", "வேண்டாம்", "உரையாடுங்கள்"),
    "te-IN": ("వినండి", "మాట్లాడండి", "అయిపోయింది", "ఒక్క క్షణం…", "మళ్ళీ వినండి", "ఇంతే", "మళ్ళీ ప్రయత్నించండి",
              "నా రోజు", "పంపండి", "ఇంకా చెప్పండి",
              "అవును, సరే", "వద్దు", "కబుర్లు చెప్పండి"),
}
WORDS = {code: dict(zip(_KEYS, words)) for code, words in _WORDS.items()}
# Shown when the browser won't let the page use the microphone.
for _code, _text in {
    "hi-IN": "कृपया माइक्रोफ़ोन की अनुमति दीजिए, फिर दोबारा दबाइए।",
    "en-IN": "Please allow the microphone, then press again.",
    "bn-IN": "অনুগ্রহ করে মাইক্রোফোনের অনুমতি দিন, তারপর আবার চাপুন।",
    "gu-IN": "કૃપા કરીને માઇક્રોફોનની મંજૂરી આપો, પછી ફરી દબાવો.",
    "kn-IN": "ದಯವಿಟ್ಟು ಮೈಕ್ರೊಫೋನ್‌ಗೆ ಅನುಮತಿ ನೀಡಿ, ನಂತರ ಮತ್ತೆ ಒತ್ತಿ.",
    "ml-IN": "ദയവായി മൈക്രോഫോണിന് അനുമതി നൽകൂ, എന്നിട്ട് വീണ്ടും അമർത്തൂ.",
    "mr-IN": "कृपया मायक्रोफोनला परवानगी द्या, मग पुन्हा दाबा.",
    "od-IN": "ଦୟାକରି ମାଇକ୍ରୋଫୋନକୁ ଅନୁମତି ଦିଅନ୍ତୁ, ତା'ପରେ ପୁଣି ଦବାନ୍ତୁ।",
    "pa-IN": "ਕਿਰਪਾ ਕਰਕੇ ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ, ਫਿਰ ਦੁਬਾਰਾ ਦਬਾਓ।",
    "ta-IN": "மைக்ரோஃபோனை அனுமதியுங்கள், பிறகு மீண்டும் அழுத்துங்கள்.",
    "te-IN": "దయచేసి మైక్రోఫోన్‌కు అనుమతి ఇవ్వండి, తర్వాత మళ్ళీ నొక్కండి.",
}.items():
    WORDS[_code]["mic"] = _text

# Who the house belongs to: (label, how prompts describe them, what the asker is to them, question set)
RELATIONS = {
    "grandparent": ("Grandparent", "a grandparent", "grandchild", "elder"),
    "parent": ("Parent", "a parent", "child", "parent"),
    "relative": ("Aunt, uncle or older relative", "an older relative", "younger relative", "elder"),
    "sibling": ("Brother, sister or cousin", "a sibling or cousin", "sibling or cousin", "peer"),
    "friend": ("Friend", "a close friend", "friend", "peer"),
}

# Story rooms in the house, with questions that would light them.
ROOMS = {
    "kitchen": ("Kitchen", "Food stories. Any dish that gets explained becomes a recipe card."),
    "courtyard": ("Courtyard", "Childhood, games, school and festivals."),
    "cupboard": ("Cupboard", "Old photos, old letters, weddings and treasured things."),
    "door": ("Front door", "Leaving home, first jobs and long journeys."),
}
ROOM_QUESTIONS = {
    "elder": {
        "kitchen": [
            "What did your kitchen smell like when you were a child?",
            "Which dish did your mother make better than anyone, and how did she make it?",
            "What did you cook the first time you cooked for the whole family?",
        ],
        "courtyard": [
            "What games did you play with your friends when you were small?",
            "Which festival did you wait for all year, and what happened that day?",
            "What was your school like, and which teacher do you still remember?",
            "What mischief did my parents get up to when they were children?",
        ],
        "cupboard": [
            "What do you remember about your wedding day?",
            "What is the oldest thing you still keep, and who gave it to you?",
            "Which clothes did you save for special days?",
        ],
        "door": [
            "What was the first thing you bought with your own money?",
            "Tell me about the day you first left home. Who came to see you off?",
            "How did you get news from family who lived far away?",
        ],
    },
    "parent": {
        "kitchen": [
            "What did you eat when money was tight, and did you like it?",
            "Which dish of your mother's have you never managed to copy?",
            "What did you cook for me first, and did I eat it?",
        ],
        "courtyard": [
            "What trouble did you get into at school that you never told me about?",
            "Who was your best friend when you were my age, and where are they now?",
            "What was I like when I was very small?",
        ],
        "cupboard": [
            "How did you two meet, and what did you first think of each other?",
            "What is something of mine that you have kept all these years?",
            "Which song or film takes you back to being young?",
        ],
        "door": [
            "What was your first job, and what did you do with your first salary?",
            "What did you want to become before life got busy?",
            "What was the hardest move or decision you made for our family?",
        ],
    },
    "peer": {
        "kitchen": [
            "What do you cook when you miss home?",
            "Which street food from our childhood would you eat right now?",
        ],
        "courtyard": [
            "What is the funniest thing we did together as children?",
            "Which teacher or neighbour do you still tell stories about?",
            "What did we fight about that seems silly now?",
        ],
        "cupboard": [
            "Which old photo of us do you like best, and what happened that day?",
            "What is one thing from those days that you still keep?",
        ],
        "door": [
            "What was your first week like in the place you live now?",
            "What has surprised you most about your life since we last lived close by?",
        ],
    },
}
# What you can start from the list. (title, one line about it); {elder} becomes their name.
THINGS = {
    "story": ("Ask for a story", "They answer by talking. You get a letter and a film in their voice."),
    "recipe": ("Ask for a recipe", "They explain a dish out loud. You get a proper recipe card."),
    "photo": ("Ask about an old photo", "They see the photo and tell you who is in it."),
    "letter": ("Read an old letter", "Photograph a handwritten page and read it in your language."),
    "day": ("Send your day", "Your small moments become one story they can listen to."),
    "phone": ("Get ready to call", "A line to say in their language, and things to ask."),
}
RECIPE_QUESTION = "How do you make {dish}?"
RECIPE_CHOICE = "Which dish does everyone ask you to make, and how do you make it?"
RECIPE_ASK = " Please explain it from the very beginning: what goes in, how much, and what you do first."
PHOTO_QUESTION = "Who is in this photo, and what happened that day?"
ROOM_OF = {question: room for group in ROOM_QUESTIONS.values() for room, questions in group.items()
           for question in questions}


def questions_in_turn(group):
    """One question from each room, then round again."""
    rooms = ROOM_QUESTIONS[group]
    return [rooms[room][n] for n in range(4) for room in ROOMS if n < len(rooms[room])]


# For a call made before there are enough letters to suggest something better.
CALL_STARTERS = ["What did you cook today?", "Who came to visit this week?", "What made you laugh recently?"]
# From 27 December to 10 January, the new year comes first.
NEW_YEAR_QUESTION = "Which New Year do you remember best, and what happened that day?"
NEW_YEAR_STARTER = "What are you looking forward to in the new year?"
ROOM_OF[NEW_YEAR_QUESTION] = "courtyard"


def is_new_year(day):
    return (day.month, day.day) >= (12, 27) or (day.month, day.day) <= (1, 10)


FIRST_LINE = "{elder}, I was thinking of you today. How are you?"

GREETING = ("{elder}, this question is from {asker}. You can answer in your own words, and take your time. "
            "Your voice will be kept safely for your family.")
THANKS = "Thank you, {elder}. I will send this to {asker}."
INVITE = "{elder}, this is for you from {asker}. Please open it, then press the big round circle and listen."
DAY_SAVED = "I have kept that safely. Tell me more, or press the big button to send your day to {asker}."
# Written out by hand: they are giving permission, so this must be exactly right in every language.
VOICE_ASK = {
    "hi-IN": "{elder}, {asker} की इच्छा है कि परिवार आपकी कहानियाँ दूसरी भाषाओं में भी सुने। इसके लिए कंप्यूटर आपकी आवाज़ की नकल करके बोलेगा। क्या आपकी इजाज़त है? हाँ या नहीं दबाइए।",
    "en-IN": "{elder}, {asker} would like the family to hear your stories in other languages too. For that, a computer will copy your voice and speak in it. Is that all right with you? Press yes or no.",
    "bn-IN": "{elder}, {asker} চায় পরিবারের সবাই আপনার গল্প অন্য ভাষাতেও শুনুক। তার জন্য কম্পিউটার আপনার গলা নকল করে বলবে। আপনি কি রাজি? হ্যাঁ বা না টিপুন।",
    "gu-IN": "{elder}, {asker}ની ઇચ્છા છે કે પરિવાર તમારી વાતો બીજી ભાષાઓમાં પણ સાંભળે. એ માટે કમ્પ્યુટર તમારા અવાજની નકલ કરીને બોલશે. શું તમારી મંજૂરી છે? હા કે ના દબાવો.",
    "kn-IN": "{elder}, ನಿಮ್ಮ ಕಥೆಗಳನ್ನು ಕುಟುಂಬದವರು ಬೇರೆ ಭಾಷೆಗಳಲ್ಲೂ ಕೇಳಲಿ ಎಂಬುದು {asker} ಆಸೆ. ಅದಕ್ಕಾಗಿ ಕಂಪ್ಯೂಟರ್ ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ನಕಲು ಮಾಡಿ ಮಾತನಾಡುತ್ತದೆ. ಇದಕ್ಕೆ ನಿಮ್ಮ ಒಪ್ಪಿಗೆ ಇದೆಯೇ? ಹೌದು ಅಥವಾ ಬೇಡ ಒತ್ತಿ.",
    "ml-IN": "{elder}, നിങ്ങളുടെ കഥകൾ മറ്റു ഭാഷകളിലും കുടുംബം കേൾക്കണമെന്നാണ് {asker} ആഗ്രഹിക്കുന്നത്. അതിനായി കമ്പ്യൂട്ടർ നിങ്ങളുടെ ശബ്ദം അനുകരിച്ച് സംസാരിക്കും. ഇതിന് സമ്മതമാണോ? ശരി അല്ലെങ്കിൽ വേണ്ട അമർത്തൂ.",
    "mr-IN": "{elder}, कुटुंबाने तुमच्या गोष्टी दुसऱ्या भाषांमध्येही ऐकाव्यात अशी {asker} यांची इच्छा आहे. त्यासाठी संगणक तुमच्या आवाजाची नक्कल करून बोलेल. तुमची परवानगी आहे का? हो किंवा नको दाबा.",
    "od-IN": "{elder}, ପରିବାର ଆପଣଙ୍କ ଗପ ଅନ୍ୟ ଭାଷାରେ ମଧ୍ୟ ଶୁଣନ୍ତୁ ବୋଲି {asker} ଚାହାନ୍ତି। ସେଥିପାଇଁ କମ୍ପ୍ୟୁଟର ଆପଣଙ୍କ ସ୍ୱର ନକଲ କରି କହିବ। ଆପଣ ରାଜି କି? ହଁ କିମ୍ବା ନା ଦବାନ୍ତୁ।",
    "pa-IN": "{elder}, {asker} ਦੀ ਇੱਛਾ ਹੈ ਕਿ ਪਰਿਵਾਰ ਤੁਹਾਡੀਆਂ ਕਹਾਣੀਆਂ ਹੋਰ ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ ਵੀ ਸੁਣੇ। ਇਸ ਲਈ ਕੰਪਿਊਟਰ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਦੀ ਨਕਲ ਕਰਕੇ ਬੋਲੇਗਾ। ਕੀ ਤੁਹਾਡੀ ਇਜਾਜ਼ਤ ਹੈ? ਹਾਂ ਜਾਂ ਨਹੀਂ ਦਬਾਓ।",
    "ta-IN": "{elder}, உங்கள் கதைகளைக் குடும்பத்தினர் வேறு மொழிகளிலும் கேட்க வேண்டும் என்பது {asker} விருப்பம். அதற்காக கணினி உங்கள் குரலைப் போலவே பேசும். இதற்கு உங்கள் சம்மதம் உண்டா? ஆம் அல்லது வேண்டாம் என்பதை அழுத்துங்கள்.",
    "te-IN": "{elder}, మీ కథలను కుటుంబం వేరే భాషల్లో కూడా వినాలని {asker} కోరిక. దాని కోసం కంప్యూటర్ మీ గొంతును అనుకరించి మాట్లాడుతుంది. దీనికి మీ అనుమతి ఉందా? అవును లేదా వద్దు నొక్కండి.",
}
DAY_SENT = "Your day is on its way to {asker}."


def house_words(family, today=None):
    """Everything a house page shows that isn't the family's own."""
    questions, starters = ROOM_QUESTIONS[RELATIONS[family["relation"] or "grandparent"][3]], CALL_STARTERS
    if is_new_year(today or datetime.now(INDIA)):
        questions = {**questions, "courtyard": [NEW_YEAR_QUESTION, *questions["courtyard"]]}
        starters = [NEW_YEAR_STARTER, *starters]
    return {"name": NAMES[family["elder_lang"]], "rooms": ROOMS, "things": THINGS,
            "questions": questions, "photo_question": PHOTO_QUESTION, "call_starters": starters,
            "language": LANGUAGES[family["elder_lang"]][1],
            "languages": {code: names[1] for code, names in LANGUAGES.items()}}


# The finished house anyone can look around. Its stories and recordings are in static/example/.
EXAMPLE = {"elder": "Dadi", "asker": "Aayan", "elder_lang": "hi-IN", "asker_lang": "en-IN", "relation": "grandparent"}
