# BATTLE ARENA 8

৮ জন পর্যন্ত খেলোয়াড়ের জন্য একটি ছোট real-time browser battle arena starter project।

## নিজের কম্পিউটারে চালানো
1. Node.js 18 বা নতুন সংস্করণ ইনস্টল করুন।
2. এই ফোল্ডারে Terminal খুলুন।
3. `npm install` চালান।
4. `npm start` চালান।
5. ব্রাউজারে `http://localhost:3000` খুলুন।

একই Wi-Fi-তে পরীক্ষা করতে সার্ভার চালানো কম্পিউটারের LAN IP ব্যবহার করুন।

## পাবলিক শেয়ারযোগ্য লিংক
Render-এ একটি **Web Service** তৈরি করুন এবং এই প্রজেক্টের GitHub repository যুক্ত করুন।
- Build Command: `npm install`
- Start Command: `npm start`
- Environment: Node
Deploy শেষ হলে Render একটি `https://....onrender.com` লিংক দেবে। সেটি বন্ধুদের পাঠান। সবাই একই Room Code লিখে JOIN BATTLE চাপবে।

## নিয়ন্ত্রণ
- কম্পিউটার: WASD / Arrow keys দিয়ে চলা, মাউস দিয়ে লক্ষ্য, Space দিয়ে গুলি।
- মোবাইল: স্ক্রিনের দিক-নির্দেশ বাটন এবং FIRE।
- সর্বোচ্চ ৮ জন প্রতি রুমে।

## নোট
এটি একটি playable starter/demo, production-grade competitive shooter নয়। সার্ভার-side hit validation, matchmaking, anti-cheat, persistent accounts, moderation, rate limiting এবং load testing যোগ করে বড় পরিসরে প্রকাশ করা উচিত। Render-এর free service নিষ্ক্রিয়তার পর ঘুমিয়ে যেতে পারে; নিরবচ্ছিন্ন খেলার জন্য উপযুক্ত always-on hosting বেছে নিন।
