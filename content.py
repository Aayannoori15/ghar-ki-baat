"""Languages, on-screen words for the grandparent's page, and starter questions."""

# code: (name in its own script, name in English)
LANGUAGES = {
    "hi-IN": ("हिन्दी", "Hindi"), "en-IN": ("English", "English"), "bn-IN": ("বাংলা", "Bengali"),
    "gu-IN": ("ગુજરાતી", "Gujarati"), "kn-IN": ("ಕನ್ನಡ", "Kannada"), "ml-IN": ("മലയാളം", "Malayalam"),
    "mr-IN": ("मराठी", "Marathi"), "od-IN": ("ଓଡ଼ିଆ", "Odia"), "pa-IN": ("ਪੰਜਾਬੀ", "Punjabi"),
    "ta-IN": ("தமிழ்", "Tamil"), "te-IN": ("తెలుగు", "Telugu"),
}

_KEYS = ("listen", "speak", "done", "wait", "again", "finish", "retry")
_WORDS = {
    "hi-IN": ("सुनिए", "बोलिए", "हो गया", "एक पल…", "फिर से सुनिए", "बस, इतना ही", "फिर से कोशिश कीजिए"),
    "en-IN": ("Listen", "Speak", "I'm done", "One moment…", "Hear it again", "That's all", "Please try again"),
    "bn-IN": ("শুনুন", "বলুন", "হয়ে গেছে", "এক মুহূর্ত…", "আবার শুনুন", "এটুকুই", "আবার চেষ্টা করুন"),
    "gu-IN": ("સાંભળો", "બોલો", "થઈ ગયું", "એક ક્ષણ…", "ફરી સાંભળો", "બસ, આટલું જ", "ફરી પ્રયત્ન કરો"),
    "kn-IN": ("ಕೇಳಿ", "ಮಾತನಾಡಿ", "ಆಯಿತು", "ಒಂದು ಕ್ಷಣ…", "ಮತ್ತೆ ಕೇಳಿ", "ಇಷ್ಟೇ", "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ"),
    "ml-IN": ("കേൾക്കൂ", "സംസാരിക്കൂ", "കഴിഞ്ഞു", "ഒരു നിമിഷം…", "വീണ്ടും കേൾക്കൂ", "ഇത്രമാത്രം", "വീണ്ടും ശ്രമിക്കൂ"),
    "mr-IN": ("ऐका", "बोला", "झालं", "एक क्षण…", "पुन्हा ऐका", "बस, एवढंच", "पुन्हा प्रयत्न करा"),
    "od-IN": ("ଶୁଣନ୍ତୁ", "କୁହନ୍ତୁ", "ହୋଇଗଲା", "ଗୋଟିଏ ମୁହୂର୍ତ୍ତ…", "ପୁଣି ଶୁଣନ୍ତୁ", "ଏତିକି", "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ"),
    "pa-IN": ("ਸੁਣੋ", "ਬੋਲੋ", "ਹੋ ਗਿਆ", "ਇੱਕ ਪਲ…", "ਫਿਰ ਸੁਣੋ", "ਬੱਸ, ਇੰਨਾ ਹੀ", "ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ"),
    "ta-IN": ("கேளுங்கள்", "பேசுங்கள்", "முடிந்தது", "ஒரு நிமிடம்…", "மீண்டும் கேளுங்கள்", "இவ்வளவுதான்", "மீண்டும் முயற்சிக்கவும்"),
    "te-IN": ("వినండి", "మాట్లాడండి", "అయిపోయింది", "ఒక్క క్షణం…", "మళ్ళీ వినండి", "ఇంతే", "మళ్ళీ ప్రయత్నించండి"),
}
WORDS = {code: dict(zip(_KEYS, words)) for code, words in _WORDS.items()}

# Story rooms in the house, with questions that would light them.
ROOMS = {
    "kitchen": ("Kitchen", "Food from the old days. Any dish that gets explained becomes a recipe card."),
    "courtyard": ("Courtyard", "Childhood, games, school and festivals."),
    "cupboard": ("Cupboard", "Old photos, weddings and treasured things."),
    "door": ("Front door", "Leaving home, first jobs and long journeys."),
}
ROOM_QUESTIONS = {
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
}
PHOTO_QUESTION = "Who is in this photo, and what happened that day?"
# Asked in turn when the grandchild hasn't chosen: one from each room, then round again.
QUESTIONS = [ROOM_QUESTIONS[room][n] for n in range(4) for room in ROOMS if n < len(ROOM_QUESTIONS[room])]
ROOM_OF = {question: room for room, questions in ROOM_QUESTIONS.items() for question in questions}
# For a call made before there are enough letters to suggest something better.
CALL_STARTERS = ["What did you cook today?", "Who came to visit this week?", "What made you laugh recently?"]
FIRST_LINE = "{elder}, I was thinking of you today. How are you?"

GREETING = ("{elder}, this question is from {asker}. You can answer in your own words, and take your time. "
            "Your voice will be kept safely for your family.")
THANKS = "Thank you, {elder}. I will send this to {asker}."
