PHOTO BOOTH KIT
===============

What's in this folder
  index.html   The booth guests use (camera, countdown, strip, Save or print)
  studio.html  Your back office: create and edit themes, names, colours, frames and your own artwork
  print.html   Print station for a laptop or tablet next to the printer
  styles.html  Client lookbook: all six booth styles, live, to show couples before they book
  send.html    Send photos: guests who asked you to send their photos, with one-tap WhatsApp and email
  get.html     The page guests' phones open from the QR code or the link you send them
  core.js      Shared code used by all the pages (keep it next to them)
  media.js     Makes the GIFs and QR codes (keep it next to them)
  Code.gs      The Google Drive backend script you paste into Google Apps Script

ONE-TIME SETUP (about 15 minutes, easiest on a computer)

1. Put the kit online (GitHub Pages: free, no badge, no monthly limit)
   - Sign up at github.com. Click + (top right) > New repository, name it photobooth,
     choose Public, then Create repository.
   - Click "uploading an existing file", drag in ALL the files from this folder
     (not the folder itself), then Commit changes.
   - Settings > Pages > Source: Deploy from a branch > Branch: main, / (root) > Save.
   - After 1-2 minutes your link is https://USERNAME.github.io/photobooth/
       Booth:          https://USERNAME.github.io/photobooth/
       Studio:         https://USERNAME.github.io/photobooth/studio.html
       Print station:  https://USERNAME.github.io/photobooth/print.html
       Send photos:    https://USERNAME.github.io/photobooth/send.html
   - Never upload a copy of Code.gs with your real passphrase in it. The repository is public.

2. Make your Google Drive backend
   - Go to script.google.com and click New project.
   - Delete what's there, paste everything from Code.gs.
   - Change KEY (near the top) to your own passphrase. Click Save.
   - Deploy > New deployment > gear icon > Web app.
     Execute as: Me.  Who has access: Anyone.  Click Deploy.
   - Allow access: choose your account > Advanced > Go to ... (unsafe) > Allow.
     (It's your own script, so this warning is expected.)
   - Copy the Web app URL.

3. Connect
   - Open the Studio, go to "Connect and set up", paste the Web app URL and your passphrase.
   - A "Photo Booth" folder appears in your Google Drive.
   - Use "Copy booth link" and "Copy print station link" to set up the other devices in one tap.
     (Those links contain your passphrase. Only send them to yourself.)

4. On the booth iPad or phone
   - Open the booth link in Safari and allow the camera. The live picture shows straight away.
   - Share > Add to Home Screen for a full-screen kiosk.
   - Settings > Accessibility > Guided Access keeps guests inside the booth.
   - Tap the nameplate for Host settings (Drive status, theme, camera, single-photo backup).

WHERE THINGS GO IN DRIVE
   Photo Booth/themes.json                    your themes
   Photo Booth/Designs/                       artwork you upload in the Studio
   Photo Booth/Strips/<Theme name>/           every finished strip, uploaded right after it's taken
   Photo Booth/Strips/<Theme name>/Singles/   the 4 single photos, if turned on in Host settings
   Photo Booth/Strips/<Theme name>/Print/     strips guests asked to print (the print station watches this)
   Photo Booth/Guests/<Theme name>/           GIFs and strips guests downloaded by QR code
   If the venue Wi-Fi drops, strips wait on the iPad and upload when it's back.

BOOTH STYLES
   Six looks for the booth screen: Curtain booth, Airplane window, Payphone, Retro telephone,
   Vintage TV and Vanity mirror. Pick one per theme in the Studio (Booth look > Booth style).
   Every style has its own printed strip, so the prints match the booth:
     Curtain booth    velvet curtain strip with a brass nameplate
     Airplane window  photos in airplane windows, boarding-pass footer (also: plain boarding pass)
     Payphone         brushed steel with a blue TELEPHONE sign
     Retro telephone  glossy red (or cream) strip with a rotary dial
     Vintage TV       wood cabinet, photos on TV screens, two knobs
     Vanity mirror    blush marble with a rose-gold frame of bulbs
   "Use the ... colours and frames" in the Studio adds that style's strips to the theme. Your own
   artwork frames stay. Any frame can use any of these designs under "Strip design", and the
   three colour boxes change to match (for example Metal / Names / Sign for the payphone).
   Themes you made before this update keep their old frames until you press that button.
   Show clients styles.html (the "Client lookbook" link in the Studio). They can type their names
   to see them on every booth, and tap "Try it" to take a practice strip with sample photos.
   Nothing they do there uses the camera or touches your Drive.

WHAT GUESTS GET
   After their 4 photos, guests see their strip and an animated GIF, and choose:
   - Print my strip: sent to the print station (or the iPad's print menu, if you choose that)
   - Get it on my phone: a QR code appears; scanning it opens their GIF and strip to save
   - Send it to me: they type their WhatsApp number or email, and you send their photos later
   Choose which options guests see in Host settings (tap the nameplate).

SENDING PHOTOS TO GUESTS
   - Open send.html (the "Send photos" link). Pick the event.
   - Each guest who asked has a WhatsApp or Email button. It opens a chat or email to them
     with your message and their personal photo link already filled in. Just press send.
   - The guest is then marked as sent. Use "Show" to see who is still waiting.
   - Edit the message at the top. {name}, {couple} and {link} fill in automatically.
   - Guests' numbers are stored in your Drive (Photo Booth > Guests). Under Singapore's PDPA,
     only use them to send the photos, and delete that folder after the event.
   You can also print every strip automatically without asking.

PRINTING AT THE EVENT
   - Print station: open print.html on a laptop, iPad or phone on the same Wi-Fi as the printer.
     Strips guests ask to print appear within about 5 seconds. Tap Print, or turn on
     "Print new strips automatically". Switch "Show" to "Every strip taken" for reprints.
   - Or set "Printing happens: On this iPad" so the booth opens the print menu itself.
     Vertical strips print two side by side on 4 x 6 in paper, so you cut them in half like a real booth.
   - Truly hands-free printing on a Windows or Mac laptop: start Chrome with the --kiosk-printing
     option so it prints straight to the default printer without the print dialog.
   - Or open the event's Drive folder on any device and print from there.

MAKING YOUR OWN FRAME ARTWORK
   - In the Studio, add "Your own artwork" to a theme and tap Template for each layout.
   - Design in Canva at the same size (2x2: 1200 x 1800 px, Vertical: 600 x 1800 px).
     The grey boxes are where the photos land. Export as PNG or JPG and upload it.

CHANGING THINGS LATER
   - Edit themes in the Studio and press Save. The booth picks it up within 2 minutes,
     or straight away from Host settings > Reload themes.
   - "Use on the booth" sets which theme the booth shows.
   - Updating the site: in your GitHub repository, Add file > Upload files, drag in the new
     files, Commit changes. Same-named files are replaced within a minute or two.
   - Changing Code.gs: Deploy > Manage deployments > pencil > Version: New version > Deploy.
     Keep your KEY line when you paste a new copy of the script.
