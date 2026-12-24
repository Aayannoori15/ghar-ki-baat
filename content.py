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

# Ordered from easy to answer to more personal.
QUESTIONS = [
    "What did your kitchen smell like when you were a child?",
    "What games did you play with your friends when you were small?",
    "What did the street outside your childhood home look like?",
    "Which festival did you wait for all year, and what happened that day?",
    "Who was your best friend when you were young?",
    "What was your school like, and which teacher do you still remember?",
    "What dish did your mother make that nobody makes the same way now?",
    "What was the first thing you bought with your own money?",
    "What do you remember about your wedding day?",
    "How did you get news from family who lived far away?",
    "What mischief did my parents get up to when they were children?",
    "What is something you wanted to learn or become when you were my age?",
]

GREETING = ("Hello {elder}. {asker} wants to hear your stories. I will ask you a question, and you can answer "
            "in your own words. Your voice will be saved for your family.")
THANKS = "Thank you, {elder}. I will send this to {asker}."
