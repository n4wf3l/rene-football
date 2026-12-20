<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Content migration: translations of the six articles published on
 * 20/12/2026, so each one reads in the five site languages (fr, en, de, nl,
 * lb). Two of them were written in English (Lutsen, the platform launch):
 * they get a French version too.
 *
 * Matched by slug (several when the title changed). An article that already
 * has translations is left alone. Skipped under tests.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (app()->environment('testing')) return;

        $articles = json_decode(<<<'JSON'
[
  {
    "slugs": [
      "premier-but-en-bgl-ligue-pour-hanibal-tesfegabir-solomon"
    ],
    "translations": {
      "en": {
        "title": "First BGL Ligue goal for Hanibal Tesfegabir Solomon",
        "excerpt": "At 18, the F91 Dudelange striker scored his first official goal for the first team on 31 October against Victoria Rosport (3-0), on matchday 12 of the BGL Ligue.",
        "content": "On 31 October 2026, **Hanibal Tesfegabir Solomon** scored his first goal in the Luxembourg league. On matchday 12 of the BGL Ligue, **F91 Dudelange** beat Victoria Rosport 3-0, and he scored the third goal in the 84th minute.\n\nAt 18, the striker has scored his first official goal for the first team.\n\n## The match\n\n- **Match:** F91 Dudelange 3-0 Victoria Rosport\n- **Competition:** BGL Ligue, matchday 12\n- **Date:** 31 October 2026\n- **Goal:** 84th minute, for 3-0\n- **Age:** 18\n\n## Already decisive on 18 October\n\nOn 18 October, against Swift Hesperange (5-0), Hanibal had already made his mark by providing the assist for the fourth goal, scored by Valentino Tallarico.\n\nAn assist and then a first goal in less than two weeks: Hanibal is confirming his progress with F91 Dudelange. Rene Football continues to support him in this new chapter."
      },
      "de": {
        "title": "Erstes Tor in der BGL Ligue für Hanibal Tesfegabir Solomon",
        "excerpt": "Mit 18 Jahren hat der Stürmer des F91 Dudelange am 31. Oktober gegen Victoria Rosport (3:0) sein erstes Pflichtspieltor für die erste Mannschaft erzielt, am 12. Spieltag der BGL Ligue.",
        "content": "Am 31. Oktober 2026 hat **Hanibal Tesfegabir Solomon** sein erstes Tor in der luxemburgischen Liga erzielt. Am 12. Spieltag der BGL Ligue gewann der **F91 Dudelange** mit 3:0 gegen Victoria Rosport, und er erzielte in der 84. Minute den dritten Treffer.\n\nMit 18 Jahren erzielt der Stürmer damit sein erstes Pflichtspieltor für die erste Mannschaft.\n\n## Das Spiel\n\n- **Spiel:** F91 Dudelange 3:0 Victoria Rosport\n- **Wettbewerb:** BGL Ligue, 12. Spieltag\n- **Datum:** 31. Oktober 2026\n- **Tor:** 84. Minute, zum 3:0\n- **Alter:** 18 Jahre\n\n## Bereits am 18. Oktober entscheidend\n\nAm 18. Oktober hatte Hanibal gegen Swift Hesperange (5:0) bereits großen Anteil am Spiel: Er bereitete das vierte Tor vor, das Valentino Tallarico erzielte.\n\nEine Torvorlage und dann ein erstes Tor in weniger als zwei Wochen: Hanibal bestätigt seine Entwicklung beim F91 Dudelange. Rene Football begleitet ihn weiterhin auf diesem neuen Abschnitt."
      },
      "nl": {
        "title": "Eerste doelpunt in de BGL Ligue voor Hanibal Tesfegabir Solomon",
        "excerpt": "De 18-jarige spits van F91 Dudelange scoorde op 31 oktober zijn eerste officiële doelpunt voor het eerste elftal, tegen Victoria Rosport (3-0), op de 12e speeldag van de BGL Ligue.",
        "content": "Op 31 oktober 2026 scoorde **Hanibal Tesfegabir Solomon** zijn eerste doelpunt in de Luxemburgse competitie. Op de 12e speeldag van de BGL Ligue won **F91 Dudelange** met 3-0 van Victoria Rosport, en hij maakte in de 84e minuut het derde doelpunt.\n\nOp 18-jarige leeftijd scoort de spits zo zijn eerste officiële doelpunt voor het eerste elftal.\n\n## De wedstrijd\n\n- **Wedstrijd:** F91 Dudelange 3-0 Victoria Rosport\n- **Competitie:** BGL Ligue, 12e speeldag\n- **Datum:** 31 oktober 2026\n- **Doelpunt:** 84e minuut, voor de 3-0\n- **Leeftijd:** 18 jaar\n\n## Al beslissend op 18 oktober\n\nOp 18 oktober, tegen Swift Hesperange (5-0), woog Hanibal al op de wedstrijd met de assist bij het vierde doelpunt, gescoord door Valentino Tallarico.\n\nEen assist en daarna een eerste doelpunt in minder dan twee weken: Hanibal bevestigt zijn vooruitgang bij F91 Dudelange. Rene Football blijft hem begeleiden in deze nieuwe fase."
      },
      "lb": {
        "title": "Éischte Gol an der BGL Ligue fir den Hanibal Tesfegabir Solomon",
        "excerpt": "Mat 18 Joer huet de Stürmer vum F91 Diddeleng den 31. Oktober géint d'Victoria Rouspert (3-0) säin éischten offizielle Gol an der éischter Equipe geschoss, um 12. Spilldag vun der BGL Ligue.",
        "content": "Den 31. Oktober 2026 huet den **Hanibal Tesfegabir Solomon** säin éischte Gol am Lëtzebuerger Championnat geschoss. Um 12. Spilldag vun der BGL Ligue huet de **F91 Diddeleng** mat 3-0 géint d'Victoria Rouspert gewonnen, an hien huet an der 84. Minutt den drëtte Gol markéiert.\n\nMat 18 Joer schéisst de Stürmer domat säin éischten offizielle Gol an der éischter Equipe.\n\n## De Match\n\n- **Match:** F91 Diddeleng 3-0 Victoria Rouspert\n- **Competitioun:** BGL Ligue, 12. Spilldag\n- **Datum:** 31. Oktober 2026\n- **Gol:** 84. Minutt, fir de 3-0\n- **Alter:** 18 Joer\n\n## Schonn den 18. Oktober decisiv\n\nDen 18. Oktober, géint de Swift Hesper (5-0), hat den Hanibal schonn op de Match gewiicht, mat der Virlag fir de véierte Gol, deen de Valentino Tallarico geschoss huet.\n\nEng Virlag an duerno en éischte Gol a manner wéi zwou Wochen: den Hanibal confirméiert seng Progressioun beim F91 Diddeleng. Rene Football begleet hien och weider an dëser neier Etapp."
      }
    }
  },
  {
    "slugs": [
      "rene-football-s-associe-a-wnrs-sport"
    ],
    "translations": {
      "en": {
        "title": "Rene Football partners with English agency WNRS Sport",
        "excerpt": "Gbolahan (WNRS Sport) and René Jacob Yougbaré are joining their networks: direct access to clubs in Germany, the Netherlands, Spain, Belgium and England for the agency's talents.",
        "content": "Rene Football is announcing a partnership with WNRS Sport, a player representation agency based in England. This collaboration widens our international network and strengthens our ability to guide our players towards professional football.\n\nAs part of this partnership, Gbolahan, an agent at WNRS Sport, and René Jacob Yougbaré, founder of Rene Football, now work together on following and placing the talents we represent.\n\nThe partnership gives us direct access to clubs in Germany, the Netherlands, Spain, Belgium and England. For our players, it means their profile is presented to the right people and backed by two complementary agencies.\n\nOur course remains the same: propelling the talents we support towards professional horizons, with high standards and over the long term."
      },
      "de": {
        "title": "Rene Football kooperiert mit der englischen Agentur WNRS Sport",
        "excerpt": "Gbolahan (WNRS Sport) und René Jacob Yougbaré bündeln ihre Netzwerke: direkte Kontakte zu Vereinen in Deutschland, den Niederlanden, Spanien, Belgien und England für die Talente der Agentur.",
        "content": "Rene Football gibt eine Partnerschaft mit WNRS Sport bekannt, einer in England ansässigen Spielerberatungsagentur. Diese Zusammenarbeit erweitert unser internationales Netzwerk und stärkt unsere Fähigkeit, unsere Spieler auf dem Weg in den Profifußball zu begleiten.\n\nIn diesem Rahmen arbeiten Gbolahan, Berater bei WNRS Sport, und René Jacob Yougbaré, Gründer von Rene Football, nun gemeinsam an der Betreuung und Vermittlung der Talente, die wir vertreten.\n\nDiese Partnerschaft öffnet uns direkte Türen zu Vereinen in Deutschland, den Niederlanden, Spanien, Belgien und England. Für unsere Spieler bedeutet das: Ihr Profil wird den richtigen Ansprechpartnern vorgestellt und von zwei sich ergänzenden Agenturen getragen.\n\nUnser Kurs bleibt derselbe: die Talente, die wir begleiten, mit hohem Anspruch und langfristig in Richtung Profifußball zu bringen."
      },
      "nl": {
        "title": "Rene Football gaat samenwerken met het Engelse agentschap WNRS Sport",
        "excerpt": "Gbolahan (WNRS Sport) en René Jacob Yougbaré bundelen hun netwerken: rechtstreekse ingangen bij clubs in Duitsland, Nederland, Spanje, België en Engeland voor de talenten van het agentschap.",
        "content": "Rene Football kondigt een samenwerking aan met WNRS Sport, een agentschap voor spelersvertegenwoordiging gevestigd in Engeland. Deze samenwerking breidt ons internationale netwerk uit en versterkt ons vermogen om onze spelers naar het profvoetbal te begeleiden.\n\nIn dit kader werken Gbolahan, spelersmakelaar bij WNRS Sport, en René Jacob Yougbaré, oprichter van Rene Football, voortaan samen aan de opvolging en plaatsing van de talenten die wij vertegenwoordigen.\n\nDit partnerschap geeft ons rechtstreekse ingangen bij clubs in Duitsland, Nederland, Spanje, België en Engeland. Voor onze spelers betekent dit dat hun dossier bij de juiste mensen terechtkomt, gedragen door twee complementaire agentschappen.\n\nOnze koers blijft dezelfde: de talenten die we begeleiden naar het profvoetbal brengen, met hoge eisen en op lange termijn."
      },
      "lb": {
        "title": "Rene Football schafft mat der englescher Agence WNRS Sport zesummen",
        "excerpt": "De Gbolahan (WNRS Sport) an de René Jacob Yougbaré verbannen hir Netzwierker: direkt Kontakter zu Veräiner an Däitschland, Holland, Spuenien, der Belsch an England fir d'Talenter vun der Agence.",
        "content": "Rene Football annoncéiert e Partenariat mat WNRS Sport, enger Agence fir Spillerberodung mat Sëtz an England. Dës Zesummenaarbecht erweidert eist internationaalt Netzwierk a stäerkt eis Fäegkeet, eis Spiller op de Wee an de Profifussball ze begleeden.\n\nAn deem Kader schaffen de Gbolahan, Agent bei WNRS Sport, an de René Jacob Yougbaré, Grënner vu Rene Football, elo zesummen um Suivi an der Plazéierung vun den Talenter, déi mir vertrieden.\n\nDëse Partenariat mécht eis direkt Diere bei Veräiner an Däitschland, Holland, Spuenien, der Belsch an England op. Fir eis Spiller heescht dat, datt hiren Dossier de richtege Leit virgestallt gëtt, ënnerstëtzt vun zwou Agencen, déi sech ergänzen.\n\nEise Cap bleift dee selwechten: d'Talenter, déi mir begleeden, mat héijen Usproch a laangfristeg a Richtung Profifussball ze bréngen."
      }
    }
  },
  {
    "slugs": [
      "rene-football-accompagne-desormais-les-clubs-dans-leur-developpement-commercial",
      "renefootball-accompagne-les-clubs-developpement-commercial"
    ],
    "translations": {
      "en": {
        "title": "Rene Football now supports clubs in their commercial development",
        "excerpt": "Partners, sponsors, investors: Rene Football puts its network at the service of football clubs to create new opportunities, in Europe and in Africa.",
        "content": "After more than fifteen years working for players, **Rene Football** is extending its activity to clubs. The agency now helps them identify and develop commercial and strategic opportunities.\n\n## A facilitator and business introducer\n\nThanks to its network of contacts and its knowledge of international football, Renefootball connects clubs with the right people:\n\n- investors and commercial partners;\n- sponsors and funding opportunities;\n- companies and players in the sports sector, for strategic partnerships.\n\nThe agency also facilitates negotiations and business relationships, and identifies sporting and economic development opportunities.\n\n## Bridges between Europe and Africa\n\nRenefootball builds commercial bridges between European and African markets, for the benefit of clubs on both continents.\n\n> **Our mission**: to create strategic connections, build lasting partnerships and generate new opportunities for football clubs.\n\nDo you represent a club with a partnership project? Discover our offer on the [Clubs page](/clubs) or [contact us](/contact?reason=club&interest=partnership)."
      },
      "de": {
        "title": "Rene Football begleitet ab sofort Vereine bei ihrer kommerziellen Entwicklung",
        "excerpt": "Partner, Sponsoren, Investoren: Rene Football stellt sein Netzwerk in den Dienst der Fußballvereine, um neue Chancen zu schaffen – in Europa wie in Afrika.",
        "content": "Nach mehr als fünfzehn Jahren im Dienst der Spieler weitet **Rene Football** seine Tätigkeit auf Vereine aus. Die Agentur unterstützt sie ab sofort dabei, kommerzielle und strategische Chancen zu erkennen und zu entwickeln.\n\n## Vermittler und Geschäftsanbahner\n\nDank seines Netzwerks und seiner Kenntnis des internationalen Fußballs bringt Renefootball die Vereine mit den richtigen Ansprechpartnern zusammen:\n\n- mit Investoren und Geschäftspartnern;\n- mit Sponsoren und Finanzierungsmöglichkeiten;\n- mit Unternehmen und Akteuren des Sports, für strategische Partnerschaften.\n\nDie Agentur erleichtert außerdem Verhandlungen und Geschäftsbeziehungen und erkennt Chancen für die sportliche und wirtschaftliche Entwicklung.\n\n## Brücken zwischen Europa und Afrika\n\nRenefootball baut kommerzielle Brücken zwischen dem europäischen und dem afrikanischen Markt – zum Vorteil der Vereine auf beiden Kontinenten.\n\n> **Unsere Mission**: strategische Verbindungen schaffen, dauerhafte Partnerschaften entwickeln und neue Chancen für Fußballvereine eröffnen.\n\nSie vertreten einen Verein und haben ein Partnerschaftsprojekt? Entdecken Sie unser Angebot auf der [Seite Vereine](/clubs) oder [kontaktieren Sie uns](/contact?reason=club&interest=partnership)."
      },
      "nl": {
        "title": "Rene Football begeleidt voortaan clubs in hun commerciële ontwikkeling",
        "excerpt": "Partners, sponsors, investeerders: Rene Football zet zijn netwerk in voor voetbalclubs om nieuwe kansen te creëren, in Europa en in Afrika.",
        "content": "Na meer dan vijftien jaar in dienst van spelers breidt **Rene Football** zijn activiteiten uit naar clubs. Het agentschap helpt hen voortaan commerciële en strategische kansen te vinden en te ontwikkelen.\n\n## Bemiddelaar en zakenaanbrenger\n\nDankzij zijn netwerk en zijn kennis van het internationale voetbal brengt Renefootball clubs in contact met de juiste gesprekspartners:\n\n- investeerders en commerciële partners;\n- sponsors en financieringsmogelijkheden;\n- bedrijven en spelers uit de sportsector, voor strategische partnerschappen.\n\nHet agentschap vergemakkelijkt ook onderhandelingen en commerciële relaties, en spoort kansen op voor sportieve en economische ontwikkeling.\n\n## Bruggen tussen Europa en Afrika\n\nRenefootball slaat commerciële bruggen tussen de Europese en Afrikaanse markten, ten voordele van clubs op beide continenten.\n\n> **Onze missie**: strategische verbindingen leggen, duurzame partnerschappen uitbouwen en nieuwe kansen creëren voor voetbalclubs.\n\nVertegenwoordigt u een club en hebt u een partnerschapsproject? Ontdek ons aanbod op de [pagina Clubs](/clubs) of [neem contact met ons op](/contact?reason=club&interest=partnership)."
      },
      "lb": {
        "title": "Rene Football begleet elo och Veräiner bei hirer kommerzieller Entwécklung",
        "excerpt": "Partner, Sponsoren, Investisseuren: Rene Football stellt säin Netzwierk an den Déngscht vun de Fussballveräiner, fir nei Chancen ze schafen, an Europa wéi an Afrika.",
        "content": "No méi wéi fofzéng Joer am Déngscht vun de Spiller erweidert **Rene Football** seng Aktivitéit op d'Veräiner. D'Agence hëlleft hinnen elo, kommerziell a strateegesch Chancen ze erkennen an z'entwéckelen.\n\n## E Vermëttler fir nei Geschäfter\n\nDuerch säin Netzwierk a säi Wëssen iwwer den internationale Fussball bréngt Renefootball d'Veräiner mat de richtege Gespréichspartner a Kontakt:\n\n- Investisseuren a kommerziell Partner;\n- Sponsoren a Finanzéierungsméiglechkeeten;\n- Betriber an Acteure vum Sport, fir strateegesch Partnerschaften.\n\nD'Agence erliichtert och Verhandlungen a kommerziell Relatiounen, a fënnt Chancen fir déi sportlech a wirtschaftlech Entwécklung.\n\n## Brécken tëscht Europa an Afrika\n\nRenefootball baut kommerziell Brécken tëscht den europäeschen an afrikanesche Mäert, zum Virdeel vun de Veräiner op béide Kontinenter.\n\n> **Eis Missioun**: strateegesch Verbindunge schafen, dauerhaft Partnerschaften entwéckelen an nei Chancen fir Fussballveräiner opmaachen.\n\nVertriede Dir e Veräin an hutt Dir e Partnerschaftsprojet? Entdeckt eis Offer op der [Säit Veräiner](/clubs) oder [kontaktéiert eis](/contact?reason=club&interest=partnership)."
      }
    }
  },
  {
    "slugs": [
      "lutsen-sohan-tizgha-joins-rene-football-and-signs-with-aj-auxerre"
    ],
    "translations": {
      "fr": {
        "title": "Lutsen Sohan Tizgha rejoint Rene Football et signe à l'AJ Auxerre",
        "excerpt": "Le latéral gauche franco-marocain, né en 2012, est le nouveau joueur de l'agence et porte désormais les couleurs de l'AJ Auxerre.",
        "content": "Rene Football est fier d'accueillir **Lutsen Sohan Tizgha** au sein de l'agence. Le jeune latéral gauche s'est engagé avec l'**AJ Auxerre**, un club à la longue tradition de formation des jeunes joueurs.\n\nNé le 13 août 2012, Lutsen est un arrière franco-marocain qui évolue sur le côté gauche. Il rejoint l'agence à un âge où chaque décision compte, et son projet se poursuit désormais à Auxerre.\n\n## L'essentiel\n\n- **Poste :** latéral gauche\n- **Club :** AJ Auxerre\n- **Date de naissance :** 13 août 2012\n- **Taille :** 1,69 m\n- **Nationalité :** française / marocaine\n\n> Un joueur professionnel, d'abord dans sa tête.\n\nPour Rene Football, cette signature est une nouvelle étape dans notre mission : propulser les talents que nous représentons vers des horizons professionnels, avec ambition et sur la durée."
      },
      "de": {
        "title": "Lutsen Sohan Tizgha kommt zu Rene Football und unterschreibt bei der AJ Auxerre",
        "excerpt": "Der französisch-marokkanische Linksverteidiger, Jahrgang 2012, ist der neueste Spieler der Agentur und trägt nun das Trikot der AJ Auxerre.",
        "content": "Rene Football freut sich, **Lutsen Sohan Tizgha** in der Agentur willkommen zu heißen. Der junge Linksverteidiger hat bei der **AJ Auxerre** unterschrieben, einem Verein mit langer Tradition in der Nachwuchsförderung.\n\nLutsen, geboren am 13. August 2012, ist ein französisch-marokkanischer Außenverteidiger, der auf der linken Seite spielt. Er kommt in einem Alter zur Agentur, in dem jede Entscheidung zählt, und sein Weg geht nun in Auxerre weiter.\n\n## Das Wichtigste\n\n- **Position:** Linksverteidiger\n- **Verein:** AJ Auxerre\n- **Geburtsdatum:** 13. August 2012\n- **Größe:** 1,69 m\n- **Nationalität:** französisch / marokkanisch\n\n> Ein Profi – zuerst im Kopf.\n\nFür Rene Football ist diese Unterschrift ein weiterer Schritt in unserer Mission: die Talente, die wir vertreten, mit Ehrgeiz und langfristig in Richtung Profifußball zu bringen."
      },
      "nl": {
        "title": "Lutsen Sohan Tizgha sluit zich aan bij Rene Football en tekent bij AJ Auxerre",
        "excerpt": "De Frans-Marokkaanse linksachter, geboren in 2012, is de nieuwste speler van het agentschap en draagt voortaan de kleuren van AJ Auxerre.",
        "content": "Rene Football is trots **Lutsen Sohan Tizgha** te verwelkomen in het agentschap. De jonge linksachter heeft getekend bij **AJ Auxerre**, een club met een lange traditie in de opleiding van jonge spelers.\n\nLutsen, geboren op 13 augustus 2012, is een Frans-Marokkaanse vleugelverdediger die op de linkerflank speelt. Hij komt bij het agentschap op een leeftijd waarop elke beslissing telt, en zijn project gaat nu verder in Auxerre.\n\n## De belangrijkste gegevens\n\n- **Positie:** linksachter\n- **Club:** AJ Auxerre\n- **Geboortedatum:** 13 augustus 2012\n- **Lengte:** 1,69 m\n- **Nationaliteit:** Frans / Marokkaans\n\n> Een profspeler, eerst in zijn hoofd.\n\nVoor Rene Football is dit een nieuwe stap in onze missie: de talenten die we vertegenwoordigen naar het profvoetbal brengen, met ambitie en op lange termijn."
      },
      "lb": {
        "title": "De Lutsen Sohan Tizgha kënnt bei Rene Football an ënnerschreift bei der AJ Auxerre",
        "excerpt": "De franséisch-marokkanesche lénksen Verteideger, Joergang 2012, ass den neiste Spiller vun der Agence an dréit elo d'Faarwe vun der AJ Auxerre.",
        "content": "Rene Football ass houfreg, den **Lutsen Sohan Tizgha** an der Agence wëllkomm ze heeschen. De jonke lénksen Verteideger huet bei der **AJ Auxerre** ënnerschriwwen, engem Veräin mat enger laanger Traditioun an der Ausbildung vu jonke Spiller.\n\nDe Lutsen, gebuer den 13. August 2012, ass e franséisch-marokkaneschen Aussenverteideger, deen op der lénkser Säit spillt. Hie kënnt an engem Alter bei d'Agence, wou all Decisioun zielt, a säi Projet geet elo zu Auxerre weider.\n\n## Dat Wichtegst\n\n- **Positioun:** lénksen Verteideger\n- **Veräin:** AJ Auxerre\n- **Gebuertsdatum:** 13. August 2012\n- **Gréisst:** 1,69 m\n- **Nationalitéit:** franséisch / marokkanesch\n\n> E Profi, als éischt am Kapp.\n\nFir Rene Football ass dës Ënnerschrëft en neie Schrëtt an eiser Missioun: d'Talenter, déi mir vertrieden, mat Ambitioun a laangfristeg a Richtung Profifussball ze bréngen."
      }
    }
  },
  {
    "slugs": [
      "rene-football-lance-sa-propre-plateforme"
    ],
    "translations": {
      "fr": {
        "title": "Rene Football lance sa propre plateforme",
        "excerpt": "ReneFootball entre dans une nouvelle ère : scouting, data et innovation au service des talents.",
        "content": "Renefootball, agence de football basée au Luxembourg, annonce avec fierté le lancement de sa nouvelle plateforme numérique, une étape importante dans sa démarche d'innovation et de transformation digitale. À une époque où les talents du football sont de plus en plus repérés, évalués et mis en avant par le numérique, l'agence s'appuie sur la technologie pour renforcer sa présence internationale et créer de nouvelles opportunités pour ses joueurs.\n\nDéveloppée en partenariat avec NA Innovations, la plateforme va bien au-delà d'un site d'agence classique. Elle réunit dans un même écosystème numérique le scouting, l'analyse de données football, les statistiques de performance, les contenus vidéo, la génération de présentations PDF professionnelles et des fiches joueurs dédiées. Chaque fonctionnalité a été pensée pour améliorer la manière dont les talents sont repérés, évalués et présentés aux clubs et aux professionnels du monde entier.\n\nDerrière ce projet ambitieux se trouve une infrastructure entièrement sur mesure, construite autour des besoins opérationnels de l'agence. Scouts, analystes data, rédacteurs, graphistes et direction : chaque membre de l'équipe dispose d'outils dédiés et de méthodes de travail simplifiées. En centralisant l'information et en automatisant les tâches essentielles, ReneFootball met en place une approche de la représentation de joueurs plus efficace, plus collaborative et portée par la technologie.\n\nCe lancement est plus qu'une avancée technologique. Il traduit l'engagement de ReneFootball à évoluer avec le football moderne. Avec une infrastructure conçue pour grandir et innover en continu, l'agence pose les bases d'un avenir où les données, la visibilité et une présentation professionnelle comptent de plus en plus pour mettre en relation les joueurs talentueux avec les bonnes opportunités.\n\nPlus de talents. Plus de données. Plus d'opportunités. Bienvenue dans la nouvelle ère de ReneFootball."
      },
      "en": {
        "title": "Rene Football launches its own platform",
        "excerpt": "ReneFootball enters a new era: scouting, data and innovation at the service of talent."
      },
      "de": {
        "title": "Rene Football startet seine eigene Plattform",
        "excerpt": "ReneFootball bricht in eine neue Ära auf: Scouting, Daten und Innovation im Dienst der Talente.",
        "content": "Renefootball, eine in Luxemburg ansässige Fußballagentur, gibt mit Stolz den Start ihrer neuen digitalen Plattform bekannt – ein wichtiger Meilenstein auf ihrem Weg zu Innovation und digitaler Transformation. In einer Zeit, in der Fußballtalente immer häufiger über digitale Kanäle entdeckt, bewertet und gefördert werden, setzt die Agentur auf Technologie, um ihre internationale Präsenz zu stärken und neue Chancen für ihre Spieler zu schaffen.\n\nDie in Partnerschaft mit NA Innovations entwickelte Plattform geht weit über eine klassische Agentur-Website hinaus. Sie vereint Scouting, Fußball-Datenanalyse, Leistungsstatistiken, Videoinhalte, die Erstellung professioneller PDF-Präsentationen und eigene Spielerprofile in einem einzigen digitalen Ökosystem. Jede Funktion wurde entwickelt, um die Art und Weise zu verbessern, wie Fußballtalente erkannt, bewertet und Vereinen und Fachleuten weltweit vorgestellt werden.\n\nHinter diesem ehrgeizigen Projekt steht eine vollständig maßgeschneiderte Infrastruktur, die auf die operativen Bedürfnisse der Agentur zugeschnitten ist. Von Scouts und Datenanalysten über Redakteure und Grafikdesigner bis hin zur Geschäftsleitung profitiert jedes Teammitglied von eigenen Werkzeugen und optimierten Arbeitsabläufen. Durch die Zentralisierung von Informationen und die Automatisierung wesentlicher Prozesse schafft ReneFootball einen effizienteren, kooperativeren und technologiegestützten Ansatz für die Spielervertretung.\n\nDieser Start ist mehr als ein technologischer Fortschritt. Er spiegelt das Engagement von ReneFootball wider, sich mit dem modernen Fußball weiterzuentwickeln. Mit einer Infrastruktur, die auf Wachstum und kontinuierliche Innovation ausgelegt ist, legt die Agentur den Grundstein für eine Zukunft, in der Daten, Sichtbarkeit und professionelle Präsentation eine immer wichtigere Rolle dabei spielen, talentierte Spieler mit den richtigen Chancen zusammenzubringen.\n\nMehr Talente. Mehr Daten. Mehr Chancen. Willkommen in der neuen Ära von ReneFootball."
      },
      "nl": {
        "title": "Rene Football lanceert zijn eigen platform",
        "excerpt": "ReneFootball stapt een nieuw tijdperk binnen: scouting, data en innovatie ten dienste van talent.",
        "content": "Renefootball, een voetbalagentschap gevestigd in Luxemburg, kondigt met trots de lancering aan van zijn nieuwe digitale platform, een belangrijke mijlpaal op zijn weg naar innovatie en digitale transformatie. In een tijd waarin voetbaltalent steeds vaker via digitale kanalen wordt ontdekt, beoordeeld en gepromoot, zet het agentschap in op technologie om zijn internationale aanwezigheid te versterken en nieuwe kansen te creëren voor zijn spelers.\n\nHet platform, ontwikkeld in samenwerking met NA Innovations, gaat veel verder dan een klassieke website van een agentschap. Het brengt scouting, voetbaldata-analyse, prestatiestatistieken, videocontent, het genereren van professionele pdf-presentaties en eigen spelersprofielen samen in één digitaal ecosysteem. Elke functie is ontworpen om de manier te verbeteren waarop voetbaltalent wordt herkend, beoordeeld en voorgesteld aan clubs en professionals wereldwijd.\n\nAchter dit ambitieuze project zit een volledig op maat gemaakte infrastructuur, gebouwd rond de operationele behoeften van het agentschap. Van scouts en data-analisten tot redacteurs, grafisch ontwerpers en directie: elk teamlid beschikt over eigen tools en gestroomlijnde werkprocessen. Door informatie te centraliseren en essentiële processen te automatiseren, kiest ReneFootball voor een efficiëntere, meer collaboratieve en technologiegedreven aanpak van spelersvertegenwoordiging.\n\nDeze lancering is meer dan een technologische vooruitgang. Ze weerspiegelt de inzet van ReneFootball om mee te evolueren met het moderne voetbal. Met een infrastructuur die gebouwd is om te groeien en voortdurend te vernieuwen, legt het agentschap de basis voor een toekomst waarin data, zichtbaarheid en een professionele presentatie een steeds grotere rol spelen om getalenteerde spelers met de juiste kansen te verbinden.\n\nMeer talent. Meer data. Meer kansen. Welkom in het nieuwe tijdperk van ReneFootball."
      },
      "lb": {
        "title": "Rene Football lancéiert seng eege Plattform",
        "excerpt": "ReneFootball geet an eng nei Ära: Scouting, Daten an Innovatioun am Déngscht vun den Talenter.",
        "content": "Renefootball, eng Fussballagence mat Sëtz zu Lëtzebuerg, annoncéiert houfreg de Start vu senger neier digitaler Plattform, e wichtege Meilesteen op sengem Wee a Richtung Innovatioun an digital Transformatioun. An enger Zäit, wou Fussballtalenter ëmmer méi iwwer digital Kanäl entdeckt, bewäert a gefördert ginn, setzt d'Agence op Technologie, fir hir international Präsenz ze stäerken an nei Chancen fir hir Spiller ze schafen.\n\nD'Plattform, déi a Partnerschaft mat NA Innovations entwéckelt gouf, geet wäit iwwer e klassesche Site vun enger Agence eraus. Si bréngt Scouting, Fussball-Datenanalys, Leeschtungsstatistiken, Videoinhalter, d'Erstelle vu professionelle PDF-Presentatiounen an eege Spillerprofiller an engem eenzegen digitalen Ökosystem zesummen. All Funktioun gouf esou konzipéiert, fir ze verbesseren, wéi Fussballtalenter erkannt, bewäert a Veräiner a Professionneller weltwäit virgestallt ginn.\n\nHannert dësem ambitiéise Projet stécht eng komplett op Mooss gemaachten Infrastruktur, déi ronderëm d'operationell Besoine vun der Agence opgebaut ass. Vu Scouten an Datenanalysten iwwer Redakteren a Grafiker bis bei d'Direktioun: all Member vun der Equipe huet seng eegen Tools a vereinfacht Aarbechtsofleef. Andeems ReneFootball d'Informatiounen zentraliséiert an déi wichtegst Prozesser automatiséiert, setzt d'Agence op eng méi effikass, méi kollaborativ an technologiegestëtzt Approche vun der Spillervertriedung.\n\nDëse Start ass méi wéi en technologesche Fortschrëtt. Hie weist, datt ReneFootball sech mam modernen Fussball weiderentwéckele wëll. Mat enger Infrastruktur, déi fir Wuesstem a stänneg Innovatioun geduecht ass, leet d'Agence de Grondsteen fir eng Zukunft, an där Daten, Visibilitéit an eng professionell Presentatioun ëmmer méi wichteg ginn, fir talentéiert Spiller mat de richtege Chancen zesummenzebréngen.\n\nMéi Talenter. Méi Daten. Méi Chancen. Wëllkomm an der neier Ära vu ReneFootball."
      }
    }
  },
  {
    "slugs": [
      "destiny-megogo-s-engage-avec-le-borussia-monchengladbach"
    ],
    "translations": {
      "en": {
        "title": "Destiny Megogo signs for Borussia Mönchengladbach",
        "excerpt": "The 16-year-old centre-back leaves KRC Genk and joins Borussia Mönchengladbach's U19s, who made his signing official on 27 February 2026.",
        "content": "Destiny Megogo has signed for Borussia Mönchengladbach. The 16-year-old centre-back, who had been playing at KRC Genk until now, joins the academy of the Foals and immediately moves into the under-19 squad.\n\nThe club made his arrival official on 27 February 2026: Borussia's U19s are strengthening their squad during the winter break ahead of the end of the DFB Youth League season.\n\n“Destiny is a talented and combative centre-back in whom we see great potential,” said Mirko Sandmüller, head of Borussia's academy, in the club's announcement.\n\nFor Rene Football, this signing rewards a journey built step by step. Supported by the agency in collaboration with WNRS Sport, Destiny now continues his development in Germany."
      },
      "de": {
        "title": "Destiny Megogo unterschreibt bei Borussia Mönchengladbach",
        "excerpt": "Der 16-jährige Innenverteidiger verlässt den KRC Genk und wechselt zur U19 von Borussia Mönchengladbach, die seine Verpflichtung am 27. Februar 2026 offiziell bekannt gab.",
        "content": "Destiny Megogo unterschreibt bei Borussia Mönchengladbach. Der 16-jährige Innenverteidiger, der bisher beim KRC Genk spielte, wechselt in das Nachwuchsleistungszentrum der Fohlen und gehört ab sofort zum Kader der U19.\n\nDer Verein gab seine Verpflichtung am 27. Februar 2026 offiziell bekannt: Die U19 der Borussia verstärkt sich in der Winterpause für den Saisonendspurt in der DFB-Nachwuchsliga.\n\n„Destiny ist ein talentierter und kampfstarker Innenverteidiger, in dem wir großes Potenzial sehen“, sagte Mirko Sandmüller, Leiter des Nachwuchsleistungszentrums der Borussia, in der Mitteilung des Vereins.\n\nFür Rene Football ist dieser Wechsel der Lohn für einen Weg, der Schritt für Schritt aufgebaut wurde. Begleitet von der Agentur in Zusammenarbeit mit WNRS Sport setzt Destiny seine Entwicklung nun in Deutschland fort."
      },
      "nl": {
        "title": "Destiny Megogo tekent bij Borussia Mönchengladbach",
        "excerpt": "De 16-jarige centrale verdediger verlaat KRC Genk en sluit aan bij de U19 van Borussia Mönchengladbach, dat zijn komst op 27 februari 2026 officieel maakte.",
        "content": "Destiny Megogo tekent bij Borussia Mönchengladbach. De 16-jarige centrale verdediger, die tot nu toe bij KRC Genk speelde, trekt naar de jeugdopleiding van de Fohlen en sluit meteen aan bij de U19.\n\nDe club maakte zijn komst officieel op 27 februari 2026: de U19 van Borussia versterkt zich tijdens de winterstop met het oog op het einde van het seizoen in de DFB Youth League.\n\n‘Destiny is een talentvolle en strijdlustige centrale verdediger in wie we veel potentieel zien’, zei Mirko Sandmüller, directeur van de jeugdopleiding van Borussia, in de aankondiging van de club.\n\nVoor Rene Football beloont deze transfer een parcours dat stap voor stap is opgebouwd. Begeleid door het agentschap in samenwerking met WNRS Sport zet Destiny zijn ontwikkeling nu voort in Duitsland."
      },
      "lb": {
        "title": "Destiny Megogo ënnerschreift bei Borussia Mönchengladbach",
        "excerpt": "De 16 Joer ale Mëttelverteideger verléisst de KRC Genk a wiesselt bei d'U19 vu Borussia Mönchengladbach, déi säin Transfert den 27. Februar 2026 offiziell gemaach huet.",
        "content": "Den Destiny Megogo ënnerschreift bei Borussia Mönchengladbach. De 16 Joer ale Mëttelverteideger, deen bis elo beim KRC Genk gespillt huet, wiesselt an d'Nowuesszentrum vun de Fohlen a gehéiert direkt zum Kader vun der U19.\n\nDe Veräin huet säi Wiessel den 27. Februar 2026 offiziell gemaach: D'U19 vun der Borussia verstäerkt sech an der Wanterpaus fir d'Enn vun der Saison an der DFB Youth League.\n\n„Den Destiny ass en talentéierten a kämpferesche Mëttelverteideger, an deem mir e grousst Potenzial gesinn“, sot de Mirko Sandmüller, Direkter vum Nowuesszentrum vun der Borussia, an der Annonce vum Veräin.\n\nFir Rene Football ass dësen Transfert de Loun fir e Wee, deen Schrëtt fir Schrëtt opgebaut gouf. Begleet vun der Agence an Zesummenaarbecht mat WNRS Sport, entwéckelt den Destiny sech elo an Däitschland weider."
      }
    }
  }
]
JSON, true, flags: JSON_THROW_ON_ERROR);

        foreach ($articles as $entry) {
            $row = DB::table('articles')->whereIn('slug', $entry['slugs'])->whereNull('translations')->first();
            if (! $row) continue;

            DB::table('articles')->where('id', $row->id)->update([
                'translations' => json_encode($entry['translations'], JSON_UNESCAPED_UNICODE),
            ]);
        }
    }

    public function down(): void
    {
        // Content only: the column itself goes with the previous migration.
    }
};
