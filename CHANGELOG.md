# Ændringer

## 0.9.0
- Ny: reservationer pr. titel. Efter en reservationssøgning (fx "mere end 10 reservationer") viser knappen "Vis pr. titel" reservationerne samlet pr. faust: Titel, Forfatter, Faust, Res., Eks., Hjemme og Res./eks. Sorteret efter reservationer pr. eksemplar (titler uden eksemplarer øverst), med filter "mindst __ res. pr. eks.", Kopiér til Excel og klik på titel → katalogsøgning. Bygger på Ciceros eget svar på søgningen; intet om lånerne bruges. Egen kontakt i opsætningen.

## 0.8.1
- Køresedler: boksen med ejer og materialenummer står nu i nederste højre hjørne af papiret. Resten af køresedlen er uændret.

## 0.8.0
- Ny: ejer og materialenummer på køresedler til fjernlån (trin 1: manuel udskrift fra fjernlånet). Når køresedlen printes, tilføjes en boks med "Ejer: Gentofte (DK-715700)" og "Materialenr.: …", så den kan findes i stakken – også når en bog videresendes og køresedlen ikke går til ejeren. Ejeren er biblioteket, der er bestilt fra; for folkebiblioteker findes kommunen ud fra biblioteksnummeret (DK-7 + kommunekode), ellers bruges navnet fra fjernlånet. Virker både med Cicero Print og browserens print. Egen kontakt i opsætningen ("Ejer på køresedler").

## 0.7.4
- Ny opsætning: kontakterne er samlet i fire kort efter, hvor i Cicero de bruges – Låner og udlån, Søgning og poster, Materialevalg og Overalt i Cicero – i to kolonner. Den fulde forklaring står, når musen holdes over en kontakt. Opdateringer ligger i en linje i bunden. Indstillingerne er de samme som før.

## 0.7.3
- IMS-linjen har nu en lille "IMS"-boks foran hyldeteksten i stedet for pilen ↳, som var for smal og pegede ind under linjen. Ctrl+C tager stadig kun hyldeteksten.
- Beskeden om en ny version siger nu også "tryk F5 i Cicero" – ellers kører den gamle udgave videre i fanen.

## 0.7.2
- IMS-placering: opslaget bruger nu Ciceros rigtige adresse `material/materialInfo` (med stort I). Med lille i svarede Cicero "404 Not Found", så der kom ingen linjer.

## 0.7.1
- IMS-placering virker nu i Cicero, hvor overskrifterne står i én tabel og rækkerne i en anden (faste overskrifter over et rulle-felt). Udvidelsen finder kolonnen Placering ud fra placeringen på skærmen i stedet for at kræve, at de er i samme tabel.

## 0.7.0
- Ny: IMS-placering på fanen Materialer. Under Placering står IMS-hyldeteksten (fx "IMS  VO krimi/spænd Jeo - Ka" (IMS i en lille boks), på lageret med hyldenummer). Musen over linjen viser IMS-placeringen og IMS-status (fx "På plads", "På lokalitet"). Kun materialer, der er med i IMS. Egen kontakt i opsætningen.
- Opsætningens afsnit "Materialevalg" hedder nu "Katalog og materialevalg".

## 0.6.7
- Klik på status: skiftet til Materialer kommer hurtigere. Udvidelsen spørger browseren, om postens glide-animation er færdig, og klikker lige når posten er landet, i stedet for at vente, til den har stået stille i 0,2 s. Det tjek bruges stadig, hvis animationen ikke kan ses.

## 0.6.6
- Klik på status: udvidelsen venter nu, til posten er gledet helt ind og står stille, før den klikker på Materialer. Klikkede den, mens posten gled ind, skjulte Cicero fanens indhold, når posten var på plads – derfor den tomme fane. Står posten ikke stille inden for 4 sekunder, klikkes der ikke.

## 0.6.5
- Klik på status: udvidelsen klikker på Materialer præcis én gang og aldrig igen (før kunne den klikke en ekstra gang, mens Cicero byggede fanerne om). Klikket sendes som et helt museklik – tryk ned, slip, klik – ligesom når man selv klikker.

## 0.6.4
- Klik på status: udvidelsen venter, til Cicero er færdig med at hente posten (højst 3 s), før den klikker på Materialer. Fanerne vises, før posten er hentet, og Cicero tegner fanens indhold forfra bagefter – et tidligt klik gav en tom fane.

## 0.6.3
- Klik på status: udvidelsen klikker på fanen Materialer én gang, så snart postens faner er der. I 0.6.2 klikkede den flere gange, så Cicero indlæste fanen forfra, og indholdet forsvandt. Højst ét klik mere, og kun hvis Cicero tydeligt selv skifter tilbage til en anden fane.

## 0.6.2
- Placeringerne vises nu i udvidelsens egen kopi af Ciceros status-tooltip (samme udseende; Ciceros skjules imens) i stedet for at flytte Ciceros. Den lægges til venstre for status, så den ikke dækker rækkerne under musen, og holder sig altid inden for vinduet. I 0.6.1 kunne Ciceros tooltip stadig rage ud over kanten.
- Klik på status (fx "3/3") åbner posten direkte på fanen Materialer. Egen kontakt i opsætningen.

## 0.6.1
- Status-tooltip'en med placeringer holder sig inden for vinduet: den skubbes ind fra højre kant, lange linjer brydes i et smalt vindue, og den lægges over rækken, hvis den ellers går ud over bunden.

## 0.6.0
- Placeringer i Ciceros status-tooltip (fx "2/5" i katalogets resultatliste): under Ciceros egne linjer står, hvor de hjemmeværende eksemplarer står – først "Hjemme her" for den filial, man står på (øverst til højre i Cicero), derefter "Andre filialer" med filialnavn. Ved 0 hjemme ændres intet. "Hjemme" pr. placering = eksemplarer minus udlånte. Egen kontakt i opsætningen.
- README, LÆSMIG og opsætningen beskriver nu præcist, hvad udvidelsen gør: beholdningen slås op i Cicero med brugerens eget login (kun læsning, kun bogens data), og Ctrl+C lægger det kopierede på udklipsholderen.

## 0.5.2
- Virker også i sandkassen på `cloud-education.nonprod.cicero-lms.com`.

## 0.5.1
- Beholdningen slutter ud for tabellens sidste kolonne ("Total") i stedet for helt ude ved panelets højre kant.

## 0.5.0
- Beholdning i bestillingspanelet under Materialevalg: når en post åbnes, vises "Beholdning" og `Eks · Hjemme · Udlånt · Bestilt · Res` ved Bestillingsoplysninger i Ciceros egen skrift. Musen over "Eks" viser placeringerne.
- Tallene hentes med det samme opslag, som Ciceros egen post-flyin bruger, og med Ciceros eget login. Adgangsbilletten bliver i Ciceros side; udvidelsen ser kun tallene.
- Egen kontakt i opsætningen (Materialevalg).

## 0.4.0
- Tjek for nye versioner: spørger GitHub højst hver 6. time og viser en besked nederst i Cicero og i opsætningen med et link til zip-filen. "Senere" skjuler den til næste dag; "Tjek nu" i opsætningen; kan slås fra. Det eneste, udvidelsen kontakter uden for Cicero, er GitHub.
- Denne version skal hentes i hånden; fra nu af siger udvidelsen selv til.

## 0.3.3
- Øjet ved CPR-felter sættes som en ekstra ikonknap til venstre for Ciceros ikoner (samme afstand, højde og farve), ud fra tekstfeltets kant og ikonområdet. Før ledte udvidelsen efter Ciceros ikoner og ramte den skjulte historik-pil (0.3.1) eller gav op pga. knappernes gennemsigtige berøringsfelt og satte øjet oven på et ikon (0.3.2). Testsiden er bygget efter Ciceros rigtige Låner-felt.

## 0.3.2
- Øjet ved CPR-felter placeres kun ud fra Ciceros synlige ikoner inde i feltets ramme (i 0.3.1 kunne det havne under feltet).

## 0.3.1
- Øjet har samme størrelse, højde, afstand og farve som Ciceros egne ikoner i feltet.

## 0.3.0
- Skjul CPR-numre: prikker mens man taster i CPR-felter og Låner-feltet, ellers `311210-****`; øjet viser hele nummeret, så længe det holdes nede. Ctrl+C kopierer hele nummeret, beskeden viser det skjult. Egen kontakt i opsætningen.

## 0.2.2
- QR-koden til CQL indeholder hele søgningen med filtre (før kun det, der stod i adressen); kun `bai=…` fjernes.

## 0.2.1
- Ctrl+C: markeringen kommer, så snart Ctrl trykkes; feltoverskrifter på egen linje kommer ikke med.
- `B` søger faust uden kode (`142694336`), materialenumre med `bmn=`.
- `R` på et materiale, der allerede ligger i kurven, går til reservering; markerede rækker kommer med, selv om der ligger noget i kurven i forvejen.
- `L`, `M`, `B` tjekker, at feltet er udfyldt, før der søges.
- `L` søger på navn, når kun navnet står i rækken; åbner kun en låner, der hedder præcis det samme.
- Lånere-siden genkendes, selv om Cicero sender videre til en længere adresse; udvidelsen genindlæser aldrig Cicero selv.
- Ctrl+Enter i et felt åbner ikke samtidig feltets egen søgning.

## 0.2.0
- Opsætning via udvidelsens ikon, én kontakt pr. funktion.
- Ctrl + mus + C: kopiér hele feltet.
- Ctrl+Enter: Gennemfør udlån / Afslut aflevering / Opret reservation.
- Ctrl+Shift+L/M/B/R: træk låner, materiale, post eller reservering med, med vælger når der er flere muligheder.

## 0.1.0
- QR-kode ved lånernummer og CQL-linjen, store forsider ved mouse-over.
