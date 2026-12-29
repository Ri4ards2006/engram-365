// Texte. Index = ID im C++ Core (core/src/program.cpp), Reihenfolge nicht ändern.

export const MODES = [
  { name: 'Prevent', text: 'Unter 45. Fordernde Bewegung, Risikofaktoren nur ab und zu.' },
  { name: 'Protect', text: '45 bis 64. Fordernde Bewegung, deine Risikofaktoren kommen am häufigsten dran.' },
  { name: 'Maintain', text: 'Ab 65. Moderate Bewegung in kürzeren Einheiten.' },
  { name: 'Gentle', text: 'Bei Einschränkungen. Kurz, ruhig, leichter Einstieg.' },
] as const;

export const QUARTERS = ['Baseline', 'Aufbau', 'Variation', 'Konsolidierung'] as const;

export const EXERCISES = [
  { name: 'Blitzblick', domain: 'Tempo', text: 'Form und Punkt erkennen, während beides immer kürzer aufblitzt.' },
  { name: 'Doppelt gemerkt', domain: 'Arbeitsgedächtnis', text: 'Dual N-Back: Ort und Buchstabe gleichzeitig im Kopf behalten.' },
  { name: 'Umschalten', domain: 'Flexibilität', text: 'Zahlen nach Regeln sortieren, die ständig wechseln.' },
  { name: 'Wortpaare', domain: 'Gedächtnis', text: 'Neue Paare lernen, alte genau dann abrufen, wenn sie verblassen.' },
] as const;

export const FLAGS = [
  { bit: 1 << 0, text: 'Ich höre schlechter als früher' },
  { bit: 1 << 1, text: 'Erhöhter Blutdruck' },
  { bit: 1 << 2, text: 'Gehen oder Stehen fällt mir schwer' },
  { bit: 1 << 3, text: 'Ich bewege mich wenig' },
  { bit: 1 << 4, text: 'Ich habe selten Kontakt zu anderen' },
  { bit: 1 << 5, text: 'Ich schlafe schlecht' },
  { bit: 1 << 6, text: 'Ich rauche' },
  { bit: 1 << 7, text: 'Gedächtnisprobleme, die mir oder anderen auffallen' },
  { bit: 1 << 8, text: 'Ich sehe schlechter als früher' },
  { bit: 1 << 9, text: 'Epilepsie oder Empfindlichkeit gegen Lichtblitze' },
  { bit: 1 << 10, text: 'Diabetes' },
  { bit: 1 << 11, text: 'Ich trinke regelmäßig Alkohol' },
] as const;
export const HEARING = 1 << 0;
export const COGNITIVE = 1 << 7;
export const PHOTOSENSITIVE = 1 << 9;

export const MOVEMENTS = [
  ['Lockerer Spaziergang', 'Eine Route, die du sonst nicht gehst.'],
  ['Zügig gehen', 'So schnell, dass Reden noch geht, Singen nicht mehr.'],
  ['Rad fahren', 'Gemütliches Tempo, draußen oder auf dem Ergometer.'],
  ['Intervalle', 'Eine Minute schnell, zwei Minuten locker, im Wechsel.'],
  ['Kraftzirkel', 'Kniebeugen, Liegestütze an der Wand oder am Boden, Unterarmstütz.'],
  ['Tanzen', 'Lieblingsmusik an. Neue Schritte zählen doppelt.'],
  ['Gleichgewicht', 'Einbeinstand neben der Küchenzeile, eine Hand immer am Halt.'],
  ['Treppen', 'Ruhig hoch und runter, mit Hand am Geländer.'],
  ['Schwimmen oder schnelles Radfahren', 'Du darfst dabei ins Schwitzen kommen.'],
  ['Dehnen und langsame Bewegungen', 'Von den Schultern bis zu den Füßen, ohne Ruck.'],
  ['Schultern und Arme im Sitzen', 'Große Kreise, erst vorwärts, dann rückwärts.'],
  ['Marschieren im Sitzen', 'Knie abwechselnd heben, Arme schwingen mit.'],
  ['Boxen im Sitzen', 'Gerade Schläge in die Luft, im Takt der Musik.'],
  ['Kraft im Sitzen', 'Zwei kleine Wasserflaschen heben und langsam senken.'],
  ['Füße und Atem', 'Füße kreisen, Zehen anziehen, dabei lang ausatmen.'],
] as const;

export const LIFESTYLE = [
  ['Jemanden anrufen', 'Kein Anlass nötig. Zehn Minuten reichen.'],
  ['Hülsenfrüchte oder Fisch essen', 'Eins davon statt Wurst oder Fertigessen.'],
  ['Eine Portion Grünes mehr', 'Spinat, Brokkoli, Salat: Hauptsache grün.'],
  ['Neues lernen', 'Eine Viertelstunde etwas, das du noch nicht kannst.'],
  ['Mit der anderen Hand', 'Zähneputzen oder Rühren mit der ungeübten Hand.'],
  ['Eine Handvoll Nüsse', 'Ungesalzen, statt Süßem. Bei Allergie lieber Beeren.'],
  ['Kopf schützen', 'Stolperfallen wegräumen oder den Fahrradhelm griffbereit legen.'],
  ['Aus dem Gedächtnis kochen', 'Ein Gericht ohne Rezept und ohne Handy.'],
  ['Erinnerung erzählen', 'Erzähl jemandem eine Geschichte von früher, mit Details.'],
  ['Cholesterin im Blick', 'Schau nach, wann dein LDL zuletzt gemessen wurde.'],
  ['Etwas lesen', 'Zehn Seiten, danach in zwei Sätzen zusammenfassen.'],
  ['Musik bewusst hören', 'Ein Stück lang nur einem Instrument folgen.'],
  ['Hörtest vereinbaren', 'Beim Akustiker oder in der HNO-Praxis. Ist schon einer geplant, passt das auch.'],
  ['Gespräch ohne Nebengeräusch', 'Radio und TV aus, dann hört und denkt es sich leichter.'],
  ['Blutdruck messen', 'Fünf Minuten sitzen, dann messen und den Wert notieren.'],
  ['Weniger Salz', 'Heute mit Kräutern, Zitrone oder Pfeffer würzen.'],
  ['Verabredung ausmachen', 'Etwas Konkretes, mit Tag und Uhrzeit.'],
  ['Unter Leute gehen', 'Markt, Verein, Café: Hauptsache, du redest mit jemandem.'],
  ['Nachbarn grüßen und fragen', 'Eine echte Frage stellen und die Antwort abwarten.'],
  ['Feste Schlafenszeit', 'Heute und morgen zur gleichen Zeit ins Bett.'],
  ['Bildschirm aus', 'Eine Stunde vor dem Schlafen kein Handy und kein TV.'],
  ['Kein Kaffee ab Mittag', 'Tee ohne Koffein oder Wasser tun es auch.'],
  ['Erste Zigarette verschieben', 'Eine Stunde später als gestern.'],
  ['Hilfe beim Aufhören suchen', 'Praxis, Apotheke oder Rauchstopp-Telefon. Zusammen klappt es öfter.'],
  ['Jede Stunde aufstehen', 'Zwei Minuten reichen, ein Timer hilft.'],
  ['Einen Weg zu Fuß', 'Eine Strecke, die du sonst fährst.'],
  ['Zucker ersetzen', 'Ein süßes Getränk heute gegen Wasser tauschen.'],
  ['Kontrolltermin prüfen', 'Wann war der letzte Langzeitzucker-Wert?'],
  ['Alkoholfreier Tag', 'Heute etwas Gutes ohne Alkohol einschenken. Wer täglich viel trinkt, hört besser mit ärztlicher Hilfe auf.'],
  ['Gläser mitzählen', 'Nur ehrlich aufschreiben, wie viele es diese Woche waren.'],
  ['Augen prüfen lassen', 'Sehtest vereinbaren oder die Brille gründlich putzen und testen.'],
] as const;

export const WORDS = (
  'Anker Apfel Bagger Ballon Bank Becher Besen Biene Birne Blume Boot Brief Brille Brot Brücke Brunnen ' +
  'Buch Burg Dach Decke Drachen Eimer Eis Ente Esel Fahne Fass Feder Fenster Fisch Flasche Flöte ' +
  'Frosch Gabel Garten Geige Glocke Gurke Hafen Hammer Handschuh Hase Hemd Honig Hut Igel Insel Jacke ' +
  'Kamel Kamm Karte Käse Kerze Kissen Koffer Korb Krone Kuchen Lampe Leiter Löffel Löwe Mantel Mond ' +
  'Mühle Muschel Nadel Nest Ofen Pfanne Pferd Pilz Pinsel Rad Regen Ring Sack Säge Schaf Schere ' +
  'Schiff Schlüssel Schnecke Seil Sofa Sonne Spiegel Stern Stiefel Tasse Teppich Trommel Turm Uhr Vogel Zaun'
).split(' ');
