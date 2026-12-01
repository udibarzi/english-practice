// The scenes, written by hand. Run: node tools/scenes_src.js  → data/scenes.json
// A(en, he, heM?) is the other speaker. B(en, he, [two wrong replies], heM?) is the player.
// Hebrew is written for a girl; heM is the same line for a boy, only where it differs.
// The wrong replies are what a Hebrew speaker might say: a literal translation, or a reply that misses the point.
const fs = require('fs');
const path = require('path');
const A = (en, he, heM) => (heM ? { w: 'A', en, he, heM } : { w: 'A', en, he });
const B = (en, he, wrong, heM) => (heM ? { w: 'B', en, he, heM, wrong } : { w: 'B', en, he, wrong });
const Q = (q, options, correct) => ({ q, options, correct });
const M1 = 'am_michael', F1 = 'af_bella', M2 = 'am_fenrir', F2 = 'af_sarah';

const scenes = [
  // ---------------- band 1: first conversations ----------------
  { id: 'new-friend', band: 1, icon: '👋', title: 'מכירים מישהי חדשה', place: 'בכיתה', cast: { A: { name: 'Emma', he: 'אמה', voice: F1 } },
    lines: [
      A("Hi! I'm Emma. What's your name?", 'היי! אני אמה. איך קוראים לך?'),
      B('Hi, Emma. My name is Sam.', 'היי אמה. קוראים לי סם.', ['I am name Sam.', 'Your name is Emma.']),
      A('Nice to meet you, Sam. How old are you?', 'נעים מאוד, סם. בת כמה את?', 'נעים מאוד, סם. בן כמה אתה?'),
      B("I'm ten years old. And you?", 'אני בת עשר. ואת?', ['I have ten years. And you?', "I'm fine, thank you."], 'אני בן עשר. ואת?'),
      A("I'm ten too! Do you like football?", 'גם אני בת עשר! את אוהבת כדורגל?', 'גם אני בת עשר! אתה אוהב כדורגל?'),
      B('Yes, I do. I play every day.', 'כן. אני משחקת כל יום.', ['Yes, I like. I playing every day.', "No, I don't have a ball."], 'כן. אני משחק כל יום.'),
      A("Great! Let's play together after school.", 'מעולה! בואי נשחק יחד אחרי בית הספר.', 'מעולה! בוא נשחק יחד אחרי בית הספר.'),
      B('Good idea! See you later.', 'רעיון טוב! נתראה אחר כך.', ['Good morning! See you yesterday.', "I'm sorry, I'm late."]),
    ],
    quiz: [Q('בת כמה אמה?', ['שמונה', 'עשר', 'שתים־עשרה'], 1), Q('מה הם יעשו אחרי בית הספר?', ['ישחקו יחד', 'יאכלו ארוחה', 'יעשו שיעורים'], 0), Q('מתי סם משחק כדורגל?', ['פעם בשבוע', 'כל יום', 'אף פעם'], 1)] },

  { id: 'ice-cream', band: 1, icon: '🍦', title: 'קונים גלידה', place: 'בגלידרייה', cast: { A: { name: 'Seller', he: 'המוכר', voice: M1 } },
    lines: [
      A('Hello! What would you like?', 'שלום! מה תרצי?', 'שלום! מה תרצה?'),
      B('Can I have ice cream, please?', 'אפשר גלידה, בבקשה?', ['I want be ice cream.', 'Do you like ice cream?']),
      A('Sure. Chocolate or vanilla?', 'בטח. שוקולד או וניל?'),
      B('Chocolate, please.', 'שוקולד, בבקשה.', ['Yes, please.', "I'm chocolate."]),
      A('Big or small?', 'גדולה או קטנה?'),
      B('Small, please. How much is it?', 'קטנה, בבקשה. כמה זה עולה?', ['Small. How many is it?', 'Big, please. How are you?']),
      A("It's three dollars.", 'זה שלושה דולרים.'),
      B('Here you are. Thank you!', 'בבקשה, הנה. תודה!', ['Here I am. Thanks!', "You're welcome!"]),
      A('Thank you! Enjoy your ice cream.', 'תודה! תיהני מהגלידה.', 'תודה! תיהנה מהגלידה.'),
    ],
    quiz: [Q('איזה טעם הוזמן?', ['וניל', 'שוקולד', 'תות'], 1), Q('איזה גודל?', ['קטנה', 'גדולה', 'ענקית'], 0), Q('כמה עולה הגלידה?', ['שני דולרים', 'שלושה דולרים', 'חמישה דולרים'], 1)] },

  { id: 'where-is', band: 1, icon: '🚻', title: 'איפה השירותים?', place: 'במוזיאון', cast: { A: { name: 'Guard', he: 'השומר', voice: M2 } },
    lines: [
      B('Excuse me. Where is the bathroom?', 'סליחה. איפה השירותים?', ['Sorry. What is the bathroom?', 'Excuse me. Who is the bathroom?']),
      A("It's on the second floor, next to the cafe.", 'הם בקומה השנייה, ליד הקפה.'),
      B('Thank you. And where are the stairs?', 'תודה. ואיפה המדרגות?', ['Thank you. And when are the stairs?', 'Please. And where is the stairs?']),
      A('Go straight and turn left.', 'ישר ואז שמאלה.'),
      B('Straight and then left. Got it!', 'ישר ואז שמאלה. הבנתי!', ['Left and then right. Got it!', "Straight and then left. I don't know!"]),
      A("That's right. The museum closes at five.", 'נכון. המוזיאון נסגר בחמש.'),
      B('OK. What time is it now?', 'אוקיי. מה השעה עכשיו?', ['OK. How much time now?', 'OK. What is the hour now?']),
      A("It's four o'clock. You have one hour.", 'השעה ארבע. יש לך שעה אחת.'),
    ],
    quiz: [Q('באיזו קומה השירותים?', ['בראשונה', 'בשנייה', 'בשלישית'], 1), Q('איך מגיעים למדרגות?', ['ישר ושמאלה', 'ישר וימינה', 'חוזרים אחורה'], 0), Q('מתי המוזיאון נסגר?', ['בארבע', 'בחמש', 'בשש'], 1)] },

  { id: 'tshirt', band: 1, icon: '👕', title: 'קונים חולצה', place: 'בחנות בגדים', cast: { A: { name: 'Assistant', he: 'המוכרת', voice: F2 } },
    lines: [
      A('Hi! Can I help you?', 'היי! אפשר לעזור לך?'),
      B("Yes, please. I'm looking for a T-shirt.", 'כן, בבקשה. אני מחפשת חולצת טי.', ["Yes, please. I'm looking a T-shirt.", "No, thanks. I'm a T-shirt."], 'כן, בבקשה. אני מחפש חולצת טי.'),
      A('What color do you want?', 'איזה צבע את רוצה?', 'איזה צבע אתה רוצה?'),
      B('Blue, please. Do you have it in small?', 'כחול, בבקשה. יש לכם במידה קטנה?', ['Blue, please. Do you have small it?', 'Blue. Are you small?']),
      A('Yes, here it is. Do you want to try it on?', 'כן, הנה היא. רוצה למדוד אותה?'),
      B('Yes, please. Where can I try it on?', 'כן, בבקשה. איפה אפשר למדוד?', ['Yes. Where I can measure it?', 'No. Where is it?']),
      A('The fitting room is over there.', 'תא המדידה נמצא שם.'),
      B("It's perfect. I'll take it!", 'היא מושלמת. אני לוקחת אותה!', ["It's perfect. I take her!", "It's too big. I'll take it!"], 'היא מושלמת. אני לוקח אותה!'),
    ],
    quiz: [Q('מה מחפשים בחנות?', ['מכנסיים', 'חולצת טי', 'נעליים'], 1), Q('באיזה צבע?', ['כחול', 'אדום', 'ירוק'], 0), Q('מה קרה בסוף?', ['החולצה הייתה גדולה מדי', 'לא הייתה מידה', 'החולצה נקנתה'], 2)] },

  { id: 'friends-house', band: 1, icon: '🏠', title: 'אצל חברה בבית', place: 'בבית של חברה', cast: { A: { name: "Mia's mom", he: 'אמא של מיה', voice: F1 } },
    lines: [
      A('Hello! Come in. Are you hungry?', 'שלום! תיכנסי. את רעבה?', 'שלום! תיכנס. אתה רעב?'),
      B("Yes, I'm a little hungry.", 'כן, אני קצת רעבה.', ['Yes, I have a little hungry.', "Yes, I'm a little angry."], 'כן, אני קצת רעב.'),
      A('Would you like a sandwich or some fruit?', 'תרצי כריך או פרי?', 'תרצה כריך או פרי?'),
      B("I'd like a sandwich, please.", 'אשמח לכריך, בבקשה.', ['I like a sandwich, please.', 'Give me a sandwich.']),
      A('Sure. And what would you like to drink?', 'בטח. ומה תרצי לשתות?', 'בטח. ומה תרצה לשתות?'),
      B('Just water, please.', 'רק מים, בבקשה.', ['Only a water, please.', 'I drink just.']),
      A('Here you go. Mia is in her room.', 'בבקשה. מיה בחדר שלה.'),
      B('Thank you very much!', 'תודה רבה!', ['Thanks you very much!', 'Please very much!']),
    ],
    quiz: [Q('מה הוגש לאכול?', ['פרי', 'כריך', 'עוגה'], 1), Q('מה לשתות?', ['מיץ', 'חלב', 'מים'], 2), Q('איפה מיה?', ['בחדר שלה', 'בגינה', 'במטבח'], 0)] },

  { id: 'park-call', band: 1, icon: '📱', title: 'קובעים להיפגש בפארק', place: 'בטלפון', cast: { A: { name: 'Tom', he: 'טום', voice: M1 } },
    lines: [
      A("Hi, it's Tom. What are you doing?", 'היי, זה טום. מה את עושה?', 'היי, זה טום. מה אתה עושה?'),
      B("Hi, Tom. I'm watching TV.", 'היי טום. אני רואה טלוויזיה.', ['Hi, Tom. I watch TV now.', "Hi, Tom. I'm seeing the TV."]),
      A('Do you want to come to the park?', 'רוצה לבוא לפארק?'),
      B('Yes! What time?', 'כן! באיזו שעה?', ['Yes! Which hour?', 'Yes! How much time?']),
      A("At four o'clock. Bring your bike!", 'בארבע. תביאי את האופניים!', 'בארבע. תביא את האופניים!'),
      B("OK. I'll ask my mom first.", 'אוקיי. אני אשאל קודם את אמא.', ['OK. I ask to my mom before.', 'OK. My mom will ask me.']),
      A('Good idea. Call me back.', 'רעיון טוב. תחזרי אליי.', 'רעיון טוב. תחזור אליי.'),
      B('She said yes! See you at four.', 'היא אמרה כן! נתראה בארבע.', ['She told yes! See you in four.', 'She said no. See you at four.']),
    ],
    quiz: [Q('לאן טום מזמין?', ['לפארק', 'לקולנוע', 'אליו הביתה'], 0), Q('מה צריך להביא?', ['כדור', 'אופניים', 'אוכל'], 1), Q('מה אמא אמרה?', ['לא', 'אולי מחר', 'כן'], 2)] },

  // ---------------- band 2: getting things done ----------------
  { id: 'pizza', band: 2, icon: '🍕', title: 'מזמינים פיצה בטלפון', place: 'בטלפון', cast: { A: { name: 'Pizza place', he: 'הפיצרייה', voice: M2 } },
    lines: [
      A("Tony's Pizza, how can I help you?", 'פיצה טוני, איך אפשר לעזור?'),
      B("Hi, I'd like to order a large pizza for delivery.", 'היי, אני רוצה להזמין פיצה גדולה במשלוח.', ['Hi, I want to invite a big pizza in delivery.', 'Hi, I like to order a large pizza to deliver.']),
      A('Sure. What toppings would you like?', 'בטח. אילו תוספות תרצו?'),
      B('Half mushrooms and half olives, please.', 'חצי פטריות וחצי זיתים, בבקשה.', ['Half of mushrooms and half of olive, please.', 'Mushrooms on olives, please.']),
      A('Anything to drink?', 'משהו לשתות?'),
      B("No, thanks. That's all.", 'לא, תודה. זה הכול.', ["No, thanks. It's everything.", 'No, thanks. This is the all.']),
      A('OK. It will be there in about forty minutes.', 'אוקיי. זה יגיע בעוד ארבעים דקות בערך.'),
      B('Great. Can I pay by card?', 'מעולה. אפשר לשלם בכרטיס?', ['Great. Can I pay in card?', 'Great. I can to pay with card?']),
      A('Yes, the driver has a card reader.', 'כן, לשליח יש מכשיר לכרטיסים.'),
    ],
    quiz: [Q('מה הוזמן?', ['שתי פיצות קטנות', 'פיצה גדולה אחת', 'פיצה ושתייה'], 1), Q('אילו תוספות?', ['פטריות וזיתים', 'בצל ותירס', 'בלי תוספות'], 0), Q('מתי הפיצה תגיע?', ['בעוד עשר דקות', 'בעוד שעה וחצי', 'בעוד ארבעים דקות בערך'], 2)] },

  { id: 'hotel', band: 2, icon: '🏨', title: "צ'ק־אין במלון", place: 'בקבלה של המלון', cast: { A: { name: 'Receptionist', he: 'פקידת הקבלה', voice: F2 } },
    lines: [
      A('Good evening. Do you have a reservation?', 'ערב טוב. יש לכם הזמנה?'),
      B('Yes, we booked a room for three nights.', 'כן, הזמנו חדר לשלושה לילות.', ['Yes, we invited a room to three nights.', 'Yes, we ordered a room on three nights.']),
      A('Can I see your passports, please?', 'אפשר לראות את הדרכונים, בבקשה?'),
      B('Of course. Here they are.', 'כמובן. הנה הם.', ['Of course. Here it is them.', 'Sure. There they were.']),
      A("Thank you. You're in room 204, on the second floor.", 'תודה. אתם בחדר 204, בקומה השנייה.'),
      B('Is breakfast included?', 'ארוחת הבוקר כלולה?', ['Does breakfast including?', 'Is the breakfast inside?']),
      A("Yes, it's served from seven to ten.", 'כן, היא מוגשת משבע עד עשר.'),
      B("Perfect. And what's the Wi-Fi password?", 'מושלם. ומה הסיסמה של הוויי־פיי?', ['Perfect. And what the code of the Wi-Fi?', 'Perfect. And how is the Wi-Fi password?']),
      A("It's on the card with your key. Enjoy your stay!", 'היא על הכרטיס עם המפתח. שהות נעימה!'),
    ],
    quiz: [Q('לכמה לילות החדר?', ['שניים', 'שלושה', 'חמישה'], 1), Q('מתי מוגשת ארוחת הבוקר?', ['משבע עד עשר', 'משש עד שמונה', 'כל היום'], 0), Q('איפה כתובה סיסמת הוויי־פיי?', ['על הדלת', 'בדרכון', 'על הכרטיס עם המפתח'], 2)] },

  { id: 'weekend-plans', band: 2, icon: '🎬', title: 'קובעים תוכניות לסוף השבוע', place: 'בהפסקה', cast: { A: { name: 'Dana', he: 'דנה', voice: F1 } },
    lines: [
      A('Are you doing anything on Saturday?', 'יש לך תוכניות לשבת?'),
      B("Not really. I don't have any plans yet.", 'לא ממש. אין לי עדיין תוכניות.', ["Not really. I don't have plans still.", 'Not really. I have no any plans already.']),
      A('Do you feel like going to the movies?', 'בא לך ללכת לקולנוע?'),
      B("Sounds good. What's playing?", 'נשמע טוב. מה מציגים?', ['Sounds good. What is showing them?', 'Hears good. What do they play?']),
      A("There's a new comedy. It starts at six.", 'יש קומדיה חדשה. היא מתחילה בשש.'),
      B("Six is a bit early for me. Is there a later show?", 'שש זה קצת מוקדם לי. יש הצגה מאוחרת יותר?', ['Six is little early to me. There is a show more late?', 'Six is a bit late for me. Is there an earlier show?']),
      A('Yes, there is one at eight thirty.', 'כן, יש אחת בשמונה וחצי.'),
      B("That works. Let's meet outside at eight.", 'זה מתאים. בואי ניפגש בחוץ בשמונה.', ["That's working. Let's meet us outside in eight.", "That's fit. Let's meeting outside at eight."], 'זה מתאים. בואי ניפגש בחוץ בשמונה.'),
      A("Deal. I'll get the tickets.", 'סגרנו. אני אקנה את הכרטיסים.'),
    ],
    quiz: [Q('איזה סרט הולכים לראות?', ['סרט אימה', 'קומדיה חדשה', 'סרט מצויר'], 1), Q('באיזו הצגה בחרו?', ['בשש', 'בשמונה', 'בשמונה וחצי'], 2), Q('מי קונה את הכרטיסים?', ['דנה', 'כל אחד לעצמו', 'ההורים'], 0)] },

  { id: 'sore-throat', band: 2, icon: '🩺', title: 'אצל הרופא', place: 'במרפאה', cast: { A: { name: 'Doctor', he: 'הרופא', voice: M1 } },
    lines: [
      A("Hello. What seems to be the problem?", 'שלום. מה הבעיה?'),
      B("I have a sore throat and a headache.", 'יש לי כאב גרון וכאב ראש.', ['My throat is paining and my head too.', 'I have pain in the throat and ache head.']),
      A('How long have you felt like this?', 'כמה זמן ההרגשה הזאת?'),
      B('Since Monday. About three days.', 'מיום שני. בערך שלושה ימים.', ['From Monday. Already three days about.', 'Since three days. On Monday.']),
      A('Do you have a fever?', 'יש לך חום?'),
      B("I'm not sure. I feel hot at night.", 'אני לא בטוחה. חם לי בלילה.', ["I'm not sure. It's hot to me in the night.", "I don't sure. I am hot at the night."], 'אני לא בטוח. חם לי בלילה.'),
      A("Let me check. Yes, a little. Drink a lot of water and rest.", 'בואו נבדוק. כן, קצת. לשתות הרבה מים ולנוח.'),
      B('Do I need to take any medicine?', 'צריך לקחת תרופה?', ['Do I need to drink any medicine?', 'I need taking some medicines?']),
      A('Just these tablets, twice a day. Come back if it gets worse.', 'רק את הכדורים האלה, פעמיים ביום. לחזור אם זה מחמיר.'),
    ],
    quiz: [Q('מה כואב?', ['הבטן', 'הגרון והראש', 'הרגל'], 1), Q('כמה זמן זה נמשך?', ['בערך שלושה ימים', 'שבוע', 'מהבוקר'], 0), Q('מה הרופא אמר?', ['ללכת לבית חולים', 'לא לשתות', 'כדורים פעמיים ביום ולנוח'], 2)] },

  { id: 'lost-phone', band: 2, icon: '🔎', title: 'איבדתי את הטלפון', place: 'במודיעין של הקניון', cast: { A: { name: 'Clerk', he: 'הפקיד', voice: M2 } },
    lines: [
      B("Excuse me, I think I lost my phone here.", 'סליחה, נראה לי שאיבדתי כאן את הטלפון.', ['Excuse me, I think I forgot my phone in here lost.', 'Sorry, I think my phone is losing here.']),
      A("I'm sorry to hear that. What does it look like?", 'מצטער לשמוע. איך הוא נראה?'),
      B("It's black, with a red case.", 'הוא שחור, עם כיסוי אדום.', ["It's black, with red cover on.", 'He is black, with a red box.']),
      A('Where did you last see it?', 'איפה ראית אותו בפעם האחרונה?'),
      B('In the food court, about an hour ago.', 'באזור האוכל, לפני שעה בערך.', ['In the food court, before one hour about.', 'On the food yard, ago an hour.']),
      A("Let me check. Yes, someone handed one in. Is this it?", 'אני בודק. כן, מישהו מסר אחד. זה הוא?'),
      B("Yes, that's mine! Thank you so much.", 'כן, זה שלי! תודה רבה.', ["Yes, it's of me! Thank you so many.", "Yes, that's my! Thanks a lot of."]),
      A('No problem. Just sign here, please.', 'אין בעיה. רק לחתום כאן, בבקשה.'),
    ],
    quiz: [Q('איך הטלפון נראה?', ['לבן עם כיסוי כחול', 'שחור עם כיסוי אדום', 'אדום בלי כיסוי'], 1), Q('איפה הוא נראה בפעם האחרונה?', ['באזור האוכל', 'בחניון', 'בחנות בגדים'], 0), Q('מה קרה בסוף?', ['הטלפון לא נמצא', 'צריך לחזור מחר', 'מישהו מסר אותו והוא חזר'], 2)] },

  { id: 'directions', band: 2, icon: '🚌', title: 'שואלים איך מגיעים', place: 'ברחוב', cast: { A: { name: 'Passerby', he: 'עוברת אורח', voice: F2 } },
    lines: [
      B('Excuse me, how do I get to the train station?', 'סליחה, איך מגיעים לתחנת הרכבת?', ['Excuse me, how I arrive to the train station?', 'Sorry, how do I come the station of train?']),
      A("It's a bit far to walk. You should take the bus.", 'זה קצת רחוק ברגל. כדאי לקחת אוטובוס.'),
      B('Which bus should I take?', 'איזה אוטובוס לקחת?', ['What bus I need take?', 'Which bus do I should take?']),
      A('Number twelve. The stop is across the street.', 'קו שתים־עשרה. התחנה מעבר לכביש.'),
      B('How often does it come?', 'כל כמה זמן הוא מגיע?', ['Every how much time it comes?', 'How many times does he come?']),
      A('Every ten minutes or so.', 'כל עשר דקות בערך.'),
      B('And where do I get off?', 'ואיפה יורדים?', ['And where do I go down?', 'And where I descend?']),
      A("At the last stop. You can't miss it.", 'בתחנה האחרונה. אי אפשר לפספס.'),
      B("Thanks a lot. You've been very helpful.", 'תודה רבה. מאוד עזרת לי.', ['Thanks a lot. You helped to me very.', 'Thank you a lot. You were very helping.']),
    ],
    quiz: [Q('איך כדאי להגיע לתחנת הרכבת?', ['ברגל', 'באוטובוס', 'במונית'], 1), Q('איפה תחנת האוטובוס?', ['מעבר לכביש', 'ליד הרכבת', 'רחוק מאוד'], 0), Q('איפה יורדים?', ['בתחנה הראשונה', 'אחרי שתי תחנות', 'בתחנה האחרונה'], 2)] },

  // ---------------- band 3: sounding natural ----------------
  { id: 'coffee-machine', band: 3, icon: '☕', title: 'שיחת חולין ליד מכונת הקפה', place: 'במשרד, יום שני בבוקר', cast: { A: { name: 'Chris', he: 'כריס', voice: M1 } },
    lines: [
      A('Morning! How was your weekend?', 'בוקר טוב! איך היה סוף השבוע?'),
      B('Pretty good, thanks. Nothing special, just caught up on sleep.', 'די טוב, תודה. שום דבר מיוחד, פשוט השלמתי שעות שינה.', ['It was in order, thanks. I completed sleep hours.', 'Good enough, thanks. I closed gaps of sleeping.']),
      A('Sounds perfect. I was running around after the kids the whole time.', 'נשמע מושלם. אני רצתי אחרי הילדים כל הזמן.'),
      B("I know the feeling. How old are they now?", 'אני מכירה את ההרגשה. בני כמה הם עכשיו?', ['I know this feeling well to me. What age have they now?', 'I recognize the feeling. In what age are they?'], 'אני מכיר את ההרגשה. בני כמה הם עכשיו?'),
      A('Five and eight. They never run out of energy.', 'חמש ושמונה. האנרגיה שלהם לא נגמרת אף פעם.'),
      B("Tell me about it. Mine are the same.", 'ספר לי על זה. שלי אותו דבר.', ['Say me about it. Mine the same thing.', "You don't need to tell me. My ones are same."]),
      A('By the way, are you joining the team lunch on Thursday?', 'דרך אגב, מצטרפים לארוחת הצוות ביום חמישי?'),
      B("I'd love to, but I might have a meeting. Can I let you know tomorrow?", 'אשמח מאוד, אבל אולי תהיה לי פגישה. אפשר לעדכן אותך מחר?', ['I will be happy, but maybe I have a meeting. I can update you tomorrow?', 'I want very much, but can be that I have meeting. I tell you tomorrow?']),
      A('Sure, no rush.', 'בטח, אין לחץ.'),
    ],
    quiz: [Q('מה נעשה בסוף השבוע?', ['טיול ארוך', 'השלמת שעות שינה', 'עבודה מהבית'], 1), Q('בני כמה הילדים של כריס?', ['חמש ושמונה', 'שלוש ושש', 'עשר ושתים־עשרה'], 0), Q('מה לגבי ארוחת הצוות?', ['התשובה היא לא', 'ההגעה בטוחה', 'אולי יש פגישה, עדכון מחר'], 2)] },

  { id: 'plumber', band: 3, icon: '🔧', title: 'מזמינים אינסטלטור', place: 'בטלפון', cast: { A: { name: 'Plumber', he: 'האינסטלטור', voice: M2 } },
    lines: [
      A("Dave's Plumbing. What can I do for you?", 'האינסטלציה של דייב. במה אפשר לעזור?'),
      B("Hi, there's a leak under my kitchen sink.", 'היי, יש נזילה מתחת לכיור במטבח.', ['Hi, I have a dripping below the sink of the kitchen.', 'Hi, water goes out under my kitchen sink.']),
      A('Is it dripping, or is the water pouring out?', 'זה מטפטף, או שהמים נשפכים?'),
      B("It's dripping, but it's getting worse. I put a bucket under it.", 'זה מטפטף, אבל זה מחמיר. שמתי דלי מתחת.', ["It's dropping, but it becomes more bad. I put a bucket below it.", "It drips, but it's going worse. I laid a pail down it."]),
      A('Did you shut off the water?', 'סגרתם את המים?'),
      B("Not yet. I'm not sure where the valve is.", 'עדיין לא. אני לא בטוחה איפה הברז הראשי.', ["Still no. I'm not sure where is the valve.", "Not already. I don't sure where the tap main is."], 'עדיין לא. אני לא בטוח איפה הברז הראשי.'),
      A("It's usually under the sink. Turn it clockwise.", 'בדרך כלל הוא מתחת לכיור. מסובבים אותו עם כיוון השעון.'),
      B('Got it. When could you come over?', 'הבנתי. מתי תוכל להגיע?', ['I understood. When you can arrive to me?', 'Understood. When could you come on?']),
      A('I can be there tomorrow between nine and eleven.', 'אני יכול להגיע מחר בין תשע לאחת־עשרה.'),
      B('That works for me. Roughly how much will it cost?', 'זה מתאים לי. בערך כמה זה יעלה?', ['It fits to me. How much it will cost in about?', "That's good on me. Around how much will it price?"]),
      A("I'll need to take a look first, but probably around a hundred.", 'אצטרך קודם להסתכל, אבל כנראה בערך מאה.'),
    ],
    quiz: [Q('מה הבעיה?', ['סתימה באמבטיה', 'נזילה מתחת לכיור במטבח', 'אין מים חמים'], 1), Q('איך סוגרים את הברז?', ['מסובבים עם כיוון השעון', 'מושכים למעלה', 'לוחצים על כפתור'], 0), Q('מתי האינסטלטור יגיע?', ['היום בערב', 'בעוד שבוע', 'מחר בין תשע לאחת־עשרה'], 2)] },

  { id: 'return-sweater', band: 3, icon: '🧥', title: 'מחזירים סוודר לחנות', place: 'בחנות', cast: { A: { name: 'Assistant', he: 'המוכרת', voice: F1 } },
    lines: [
      A('Hi there. How can I help?', 'שלום. איך אפשר לעזור?'),
      B("Hi. I'd like to return this sweater, please.", 'היי. אני רוצה להחזיר את הסוודר הזה, בבקשה.', ['Hi. I want to give back this sweater, please.', 'Hi. I like to return back this sweater, please.']),
      A("Sure. Is there something wrong with it?", 'בטח. יש איתו בעיה?'),
      B('It shrank the first time I washed it.', 'הוא התכווץ בכביסה הראשונה.', ['It got small in the first laundry.', 'It shrinked at the first time I laundered it.']),
      A("Oh, I'm sorry about that. Do you have the receipt?", 'אוי, מצטערת. יש לך את הקבלה?'),
      B("Yes, here it is. I bought it last week.", 'כן, הנה היא. קניתי אותו בשבוע שעבר.', ['Yes, here she is. I bought it in the last week.', 'Yes, here it is. I have bought it before a week.']),
      A('Would you like a refund or an exchange?', 'תרצו החזר כספי או החלפה?'),
      B("I'd rather get a refund, if that's possible.", 'אני מעדיפה החזר כספי, אם אפשר.', ['I prefer more a money return, if possible.', "I'd rather to get refund, if it's able."], 'אני מעדיף החזר כספי, אם אפשר.'),
      A('No problem. It will go back onto your card in a few days.', 'אין בעיה. הכסף יחזור לכרטיס בתוך כמה ימים.'),
      B("That's great. Thanks for your help.", 'מעולה. תודה על העזרה.', ["That's great. Thanks on the help.", "It's great. Thank you for you help."]),
    ],
    quiz: [Q('מה הבעיה עם הסוודר?', ['הצבע דהה', 'הוא התכווץ בכביסה', 'הוא נקרע'], 1), Q('מתי הוא נקנה?', ['בשבוע שעבר', 'לפני חודש', 'אתמול'], 0), Q('מה נבחר בסוף?', ['החלפה למידה אחרת', 'זיכוי לחנות', 'החזר כספי לכרטיס'], 2)] },

  { id: 'mechanic', band: 3, icon: '🚗', title: 'במוסך', place: 'במוסך', cast: { A: { name: 'Mechanic', he: 'המוסכניק', voice: M1 } },
    lines: [
      A("What's going on with the car?", 'מה קורה עם האוטו?'),
      B("It's making a strange noise when I brake.", 'הוא עושה רעש מוזר כשאני בולמת.', ["It does a weird noise when I'm stopping.", 'It makes strange noise when I break.'], 'הוא עושה רעש מוזר כשאני בולם.'),
      A('What kind of noise? A squeak or a grinding sound?', 'איזה רעש? חריקה או רעש של שחיקה?'),
      B("More of a squeak. It started a couple of days ago.", 'יותר חריקה. זה התחיל לפני יומיים.', ['More like squeak. It began before two days.', 'More a squeaking. It started since a couple days.']),
      A('Sounds like the brake pads are worn out.', 'נשמע שרפידות הבלמים נשחקו.'),
      B('Is it safe to drive in the meantime?', 'בטוח לנסוע בינתיים?', ['Is it safe driving in the between time?', 'It is safe to travel meanwhile?']),
      A("I wouldn't put it off. We can replace them today.", 'לא הייתי דוחה את זה. אפשר להחליף אותן היום.'),
      B('Could you give me a rough estimate first?', 'אפשר לקבל קודם הערכת מחיר בערך?', ['Can you give me a price evaluation about before?', 'Could you tell me an estimated rough first?']),
      A('Around two hundred, parts and labor.', 'בערך מאתיים, חלקים ועבודה.'),
      B("OK, go ahead. How long will it take?", 'אוקיי, קדימה. כמה זמן זה ייקח?', ['OK, forward. How much time it will take?', 'OK, go on ahead. How long it takes?']),
      A('About an hour. You can wait in the lounge.', 'בערך שעה. אפשר לחכות בפינת ההמתנה.'),
    ],
    quiz: [Q('מתי נשמע הרעש?', ['כשמתניעים', 'כשבולמים', 'כשנוסעים מהר'], 1), Q('מה המוסכניק חושב שהבעיה?', ['רפידות הבלמים נשחקו', 'הצמיג מפונצ׳ר', 'המצבר חלש'], 0), Q('כמה זה יעלה וכמה זמן?', ['חמישים, עשר דקות', 'אלף, יומיים', 'בערך מאתיים, בערך שעה'], 2)] },

  { id: 'decline-dinner', band: 3, icon: '🍽️', title: 'לסרב בנימוס להזמנה', place: 'בטלפון עם חברה', cast: { A: { name: 'Sarah', he: 'שרה', voice: F2 } },
    lines: [
      A("We're having a few people over for dinner on Friday. Can you make it?", 'אנחנו מזמינים כמה אנשים לארוחת ערב ביום שישי. מתאים לכם?'),
      B("That sounds lovely, but I'm afraid we can't this Friday.", 'זה נשמע מקסים, אבל לצערי אנחנו לא יכולים בשישי הזה.', ['It hears lovely, but to my sorrow we cannot in this Friday.', "That sounds lovely, but I'm scared we don't can this Friday."]),
      A('Oh, what a shame. Do you have other plans?', 'אוי, חבל. יש לכם תוכניות אחרות?'),
      B("Yes, we already promised to visit my parents.", 'כן, כבר הבטחנו לבקר את ההורים שלי.', ['Yes, we promised already to visit at my parents.', 'Yes, we have promise already for visiting my parents.']),
      A('No worries. Maybe another time?', 'לא נורא. אולי בפעם אחרת?'),
      B("Definitely. How about the weekend after?", 'בהחלט. מה לגבי סוף השבוע שאחריו?', ['For sure yes. What about the weekend after it?', 'Definitely. How it is the weekend next after?']),
      A('That could work. Let me check with Mark and get back to you.', 'זה יכול להתאים. אבדוק עם מארק ואחזור אליך.'),
      B("Sounds like a plan. Thanks so much for thinking of us.", 'נשמע טוב. תודה רבה שחשבתם עלינו.', ['Sounds as plan. Thanks very much that you thought on us.', 'It sounds a plan. Thank you so much for think about us.']),
      A('Of course! Talk soon.', 'בטח! נדבר בקרוב.'),
    ],
    quiz: [Q('למה אי אפשר להגיע ביום שישי?', ['יש עבודה', 'הובטח ביקור אצל ההורים', 'מישהו חולה'], 1), Q('מה הוצע במקום?', ['סוף השבוע שאחריו', 'ארוחת בוקר מחר', 'לבטל לגמרי'], 0), Q('מה שרה תעשה עכשיו?', ['תזמין אנשים אחרים', 'תבטל את הארוחה', 'תבדוק עם מארק ותחזור'], 2)] },

  { id: 'noisy-neighbor', band: 3, icon: '🔊', title: 'לבקש מהשכן להנמיך', place: 'בדלת של השכן', cast: { A: { name: 'Neighbor', he: 'השכן', voice: M2 } },
    lines: [
      A('Oh, hi. Is everything OK?', 'אה, היי. הכול בסדר?'),
      B("Hi, sorry to bother you. I live downstairs.", 'היי, סליחה על ההפרעה. אני גרה למטה.', ['Hi, sorry that I disturb. I live in down.', 'Hi, excuse me for bothering to you. I am living under.'], 'היי, סליחה על ההפרעה. אני גר למטה.'),
      A("Right, of course. What's up?", 'נכון, בטח. מה קורה?'),
      B("I was wondering if you could turn the music down a little.", 'רציתי לשאול אם אפשר להנמיך קצת את המוזיקה.', ['I wanted to ask if you can to lower a little the music.', 'I wondered that you could make the music more quiet a bit.']),
      A("Oh no, is it that loud? I had no idea.", 'אוי לא, זה כל כך חזק? לא היה לי מושג.'),
      B("It's just that the kids are trying to sleep.", 'פשוט הילדים מנסים לישון.', ['It is simply the kids try sleeping.', "It's only because the kids are trying to asleep."]),
      A("I'm so sorry. I'll turn it down right away.", 'אני ממש מצטער. אני מנמיך מיד.'),
      B("Thanks, I really appreciate it. Have a good night.", 'תודה, אני מאוד מעריכה את זה. לילה טוב.', ['Thanks, I very appreciate this. Good night to you.', "Thanks, I'm really appreciating. Have good night."], 'תודה, אני מאוד מעריך את זה. לילה טוב.'),
      A('You too. And sorry again!', 'גם לכם. ושוב סליחה!'),
    ],
    quiz: [Q('מה הבקשה מהשכן?', ['להזיז את האוטו', 'להנמיך את המוזיקה', 'להחזיר משהו'], 1), Q('למה זה מפריע?', ['הילדים מנסים לישון', 'יש פגישת עבודה', 'מישהו חולה'], 0), Q('איך השכן הגיב?', ['כעס', 'סגר את הדלת', 'התנצל והנמיך מיד'], 2)] },
];

fs.writeFileSync(path.join(__dirname, '../data/scenes.json'), JSON.stringify({ voices: { f: 'af_heart', m: 'am_puck' }, scenes }));
console.log(scenes.length + ' scenes, ' + scenes.reduce((n, s) => n + s.lines.length, 0) + ' lines');
