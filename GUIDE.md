# Auto Video Creator | Roman Urdu setup guide

[Download the PDF](docs/Auto-Video-Creator-Setup.pdf)


## 1. Auto Video Creator

Roman Urdu setup guide   /   Windows 10 aur 11   /   PowerShell

### Apni pehli video kaise banayein?

Is guide mein aap project download karenge, zaroori tools install karenge aur ek tasveer aur awaaz se MP4 banayenge. Shuru karne ke liye paid account zaroori nahi hai.

### Rasta 1   /   Bina API key ke

Pehle pages 2 aur 3 follow karein. Phir seedha page 6 par jaayein. My script mein apna matn paste karein aur Record myself se awaaz record karein. Render ke liye internet aur available public Space chahiye.

### Rasta 2   /   AI se script likhwayein

Page 4 par Groq ki key banayein. Gemini aur ElevenLabs optional hain. Page 5 par voice aur video ki settings hain. Dono servers page 6 par start honge.

[Project ka source code dekhein](https://github.com/nomankhan0347893-web/Auto-video-creator)

**Guide ka naqsha**

02 Tools   /   03 Install   /   04 Script keys   /   05 Voice aur render
06 Servers   /   07 Pehli video   /   08 Errors aur dobara start

## 2. Pehle ye tools install karein

Har purple link par click karke official download page kholein.

[01    Git for Windows](https://git-scm.com/download/win)

Windows installer chalayein. Default options aam tor par kaafi hain. Git se project ki copy milegi.

[02    Python 3.12, 64-bit](https://www.python.org/downloads/windows/)

Python 3.12 ka Windows installer ya Python Install Manager use karein. Manager mein py install 3.12 chalayein. Classic installer mein Python launcher aur Add Python to PATH select karein.

[03    Node.js 24 LTS](https://nodejs.org/en/download)

Windows x64 installer mein npm bhi install karein. Ye frontend ke liye hai.

[04    FFmpeg aur FFprobe](https://ffmpeg.org/download.html)

Windows builds mein Gyan ka full build lein. ZIP extract karein. Jis bin folder mein ffmpeg.exe aur ffprobe.exe hain us ka path copy karein. Start menu se Edit environment variables for your account kholein. User variables mein Path > Edit > New se ye path add karein.

### Nayi PowerShell window mein check karein

~~~
git --version
py -3.12 --version
node --version
npm.cmd --version
ffmpeg -version
ffprobe -version
~~~

Har command par version nazar aana chahiye. Agar koi command missing hai to page 8 dekhein.

## 3. Project ki local copy

Commands ek ek karke PowerShell mein chalayein. Folder ke naam ko na badlein.

### 01    GitHub se download karein

~~~
Set-Location $HOME
git clone https://github.com/nomankhan0347893-web/Auto-video-creator.git
Set-Location Auto-video-creator
Get-ChildItem -Name
~~~

Is folder ko project root kehte hain. Yahan backend aur frontend dikhne chahiye. Agar pehle hi clone kiya hua hai to us folder mein jaayein aur clone dobara na karein.

### 02    Python ka alag environment banayein

~~~
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
~~~

Installation complete hone dein. Hum seedha .venv ka Python chala rahe hain, is liye activate command ya PowerShell ki execution policy badalne ki zaroorat nahi.

### 03    Backend ki settings file banayein

~~~
if (!(Test-Path backend\.env)) {
  Copy-Item backend\.env.example backend\.env
}
notepad backend\.env
~~~

**File ka naam check karein**

File backend\.env honi chahiye, .env.txt nahi. Is mein TALKING_PHOTO_PROVIDER=sadtalker rehne dein. Agar aap My script use karenge to file save karke page 6 par jaayein.

## 4. Groq ki API key banayein

AI draft ke liye sirf apne selected provider ki key chahiye.

[Groq Console   /   API Keys](https://console.groq.com/keys)

1. Sign in karein. Zaroorat par email verify karein aur apni organization select karein.

2. Create API Key par click karein. Naam auto-video-local rakh sakte hain. Key banne par copy karein.

3. Notepad mein backend\.env kholein. GROQ_API_KEY= ke baad apni asli key paste karein. Neeche sirf misaal hai. Placeholder ko poora replace karein.

~~~
GROQ_API_KEY=YOUR_GROQ_KEY
~~~

4. Ctrl+S dabayein. Agar backend chal raha hai to us terminal mein Ctrl+C dabakar page 6 ki start command dobara chalayein. App mein AI draft aur Groq · GPT-OSS 20B select karein.

[Doosra option   /   Google AI Studio](https://aistudio.google.com/apikey)

Gemini ke liye sign in karein. API Keys mein project select ya import karke Create API key karein. Key copy karke GOOGLE_API_KEY ke samne paste karein. App mein Gemini select karein.

~~~
GOOGLE_API_KEY=YOUR_GOOGLE_KEY
~~~

**Apni key private rakhein**

Key GitHub, screenshots, comments ya VITE_ variables mein na daalein. Agar key share ho jaaye to provider se revoke karke nayi banayein. Quota aur billing apne account mein check karein.

## 5. Awaaz aur render ki settings

Har voice service ke liye account banana zaroori nahi hai.

### Bina key ke voice options

Edge mein Urdu ke liye Male ya Female select karein. Urdu script se shuru karein aur pronunciation zaroor sunein. Google gTTS bhi online hai. Piper ke English models pehli dafa download hote hain. Record myself ke liye browser mein microphone allow karein.

[ElevenLabs   /   API key ki instructions](https://elevenlabs.io/docs/help-center/technical/how-do-i-authorize-myself-using-an-api-key)

ElevenLabs mein sign in karke Developers > API Keys kholein. Create Key se nayi key banayein. Agar permissions restrict kar rahe hain to Text to Speech ki access dein. Key ko backend\.env mein save karein. Is option par credits lag sakte hain.

~~~
ELEVENLABS_API_KEY=YOUR_ELEVENLABS_KEY
~~~

### Video render ki default settings

~~~
TALKING_PHOTO_PROVIDER=sadtalker
SADTALKER_TIMEOUT_SECONDS=300
~~~

[Optional   /   Hugging Face access token](https://huggingface.co/settings/tokens)

Pehle bina token test karein. Agar trusted Space ke liye login chahiye to New token se limited read access wala token banayein. Backend file mein HF_TOKEN wali line se # hata kar token paste karein. Ek specific compatible Space ke liye SADTALKER_SPACE=owner/space mein us ka asli ID likhein.

**Upload se pehle**

Default pipeline tasveer aur awaaz alag alag public Hugging Face Spaces ko bhej sakti hai. Sirf ijazat wala material use karein. Cancel karne se pehle bheji hui files wapas nahi aatin.

## 6. Dono servers start karein

Do PowerShell windows kholein. App use karte waqt dono khuli rakhein.

### Terminal 1    /    FastAPI backend

~~~
Set-Location "$HOME\Auto-video-creator\backend"
..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8080
~~~

Application startup complete aane ka intezar karein. Neeche link kholne par {"status":"ok"} milna chahiye. Is window mein frontend ki commands na chalayein.

[Backend test   /   http://127.0.0.1:8080/](http://127.0.0.1:8080/)

[API documentation   /   http://127.0.0.1:8080/docs](http://127.0.0.1:8080/docs)

### Terminal 2    /    React frontend

~~~
Set-Location "$HOME\Auto-video-creator\frontend"
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
~~~

npm.cmd ci pehli baar packages install karta hai. Vite start hone par neeche wala address browser mein kholein. Idea, Script, Voice aur Video ke steps dikhne chahiye.

[Editor kholein   /   http://localhost:5173](http://localhost:5173)

**Agar aapne folder kahin aur rakha hai**

Dono Set-Location commands mein $HOME\Auto-video-creator ki jagah apna project path likhein. Local setup mein VITE_API_URL khaali set na karein. Agar frontend\.env mein purana URL hai to us line ko hata kar Vite restart karein.

## 7. Pehli video banayein

Shuru mein chhota sample rakhein. Is se har step check karna aasaan hai.

### 01    Idea

Video idea mein Solar panels likhein. My script select karke neeche ka matn paste karein aur Review script dabayein. AI ke liye Roman Urdu, Short story, 20 seconds aur Groq ke saath Generate script dabayein.

~~~
Sooraj ki roshni jab solar panel par parti hai,
to us ke cells bijli banate hain.
~~~

### 02    Script

Matn parh kar ghaltiyan theek karein. Rewrite draft ke liye provider key chahiye. Jab matn tayyar ho to Choose voice par click karein.

### 03    Voice

Record myself > Start recording par click karein. Matn parhein, Stop recording dabayein aur take sunein. Ya AI voice se service, language aur available voice select karke Generate audio dabayein. Preview ke baad Use narration par click karein.

### 04    Video

Saaf, saamne se li hui JPEG ya PNG lagayein. Tasveer 8 MB aur 25 megapixels se kam rakhein. Pehli baar Original frame rakhein. Doosre options mein 9:16, 1:1 aur 16:9 ke saath 480p, 720p ya 1080p milte hain.

Burn-in subtitles, brand name aur color optional hain. Create video dabayein. Render complete hone par preview dekhein aur Download last export se MP4 save karein.

**Dobara export**

Frame badal kar Export with these settings dabayein. Wohi render dobara use ho sakta hai. Subtitles ki timing script se estimate hoti hai. Download se pehle sync check karein.

## 8. Agar koi step ruk jaaye

Pehle woh terminal dekhein jahan error aaya hai.

### Command not found ya ModuleNotFoundError

Terminal dobara kholein aur page 2 ke versions check karein. Python error ke liye project root se page 3 ki pip install command chalayein. FFmpeg ki bin directory Path mein honi chahiye.

### Cannot reach the server ya port in use

Page 6 ka backend test kholein. Apne purane server ki window mein Ctrl+C dabayein. Phir backend 8080 aur frontend 5173 par start karein. Browser mein localhost:5173 hi kholein.

### Script ya voice generate nahi hoti

Selected service ki key, account access aur quota check karein. .env badalne ke baad backend restart karein. 401 par key check karein. 429 par quota ya rate limit check karein. My script aur Record myself se workflow test kar sakte hain.

### Render fail ho gaya

Public Space offline, busy ya incompatible ho sakta hai. Internet, ffmpeg aur ffprobe check karein. Chhoti recording se retry karein. Server restart se approvals reset hote hain. Recent drafts mein script mil sakti hai, photo aur recording dobara deni hongi.

### Agli baar project kaise chalayein?

Kaam ke baad dono terminals mein Ctrl+C dabayein. Agli baar page 6 ki commands chalayein. npm.cmd ci aur Python installation tabhi repeat karein jab dependencies badlein ya install missing ho.

**Apni files ka khayal rakhein**

Browser mein 12 drafts tak save hote hain. Backend ke uploaded_photos, generated_audio aur generated_videos folders mein files reh sakti hain. Public post mein .env ya personal media share na karein.
