        // -----------------------------------------------------------
        // 1. DATABASE DISPENSA CATEGORIZZATO (PER IL CLIENTE)
        // -----------------------------------------------------------
        const PANTRY_CATEGORIES = [
            {
                id: 'proteine',
                title: '🍗 Proteine (Carne, Pesce, Uova, Legumi)',
                items: [
                    { id: 'uova', name: 'Uova / Albumi', icon: '🥚', common: true },
                    { id: 'pollo', name: 'Petto di Pollo', icon: '🍗', common: true },
                    { id: 'tacchino', name: 'Tacchino / Macinato magro', icon: '🦃', common: false },
                    { id: 'salmone', name: 'Salmone (fresco o affumicato)', icon: '🍣', common: true },
                    { id: 'tonno', name: 'Tonno al naturale / sott\'olio', icon: '🐟', common: true },
                    { id: 'merluzzo', name: 'Merluzzo / Filetto di pesce bianco', icon: '🐟', common: false },
                    { id: 'gamberi', name: 'Gamberi / Mazzancolle', icon: '🦐', common: false },
                    { id: 'manzo', name: 'Manzo / Macinato scelto', icon: '🥩', common: false },
                    { id: 'guanciale', name: 'Guanciale / Pancetta / Prosciutto', icon: '🥓', common: false },
                    { id: 'ceci', name: 'Ceci / Farina di ceci', icon: '🫘', common: true },
                    { id: 'lenticchie', name: 'Lenticchie / Fagioli', icon: '🫘', common: false }
                ]
            },
            {
                id: 'latticini',
                title: '🥛 Latticini, Formaggi & Alternative',
                items: [
                    { id: 'yogurt greco', name: 'Yogurt Greco (0% o 2%)', icon: '🥣', common: true },
                    { id: 'ricotta', name: 'Ricotta (vaccina o light)', icon: '🧀', common: true },
                    { id: 'latte', name: 'Latte (vaccino o bevanda vegetale)', icon: '🥛', common: true },
                    { id: 'parmigiano', name: 'Parmigiano / Grana / Pecorino', icon: '🧀', common: true },
                    { id: 'mozzarella', name: 'Mozzarella (classica o light)', icon: '🧀', common: true },
                    { id: 'feta', name: 'Feta Greca / Fiocchi di latte', icon: '🧀', common: false },
                    { id: 'mascarpone', name: 'Mascarpone / Panna', icon: '🍮', common: false },
                    { id: 'formaggio spalmabile', name: 'Formaggio spalmabile (Philadelphia)', icon: '🧀', common: false },
                    { id: 'burro', name: 'Burro', icon: '🧈', common: false }
                ]
            },
            {
                id: 'carboidrati',
                title: '🌾 Carboidrati, Cereali & Farine',
                items: [
                    { id: 'avena', name: 'Fiocchi d\'Avena / Farina d\'Avena', icon: '🌾', common: true },
                    { id: 'pasta', name: 'Pasta (classica, integrale o legumi)', icon: '🍝', common: true },
                    { id: 'riso', name: 'Riso (Basmati, Carnaroli, Venere)', icon: '🍚', common: true },
                    { id: 'patate', name: 'Patate / Patate dolci', icon: '🥔', common: true },
                    { id: 'pane', name: 'Pane / Pan carré / Fette biscottate', icon: '🍞', common: true },
                    { id: 'farina', name: 'Farina (00, integrale o tipo 1)', icon: '🥡', common: true },
                    { id: 'farro', name: 'Farro / Quinoa / Couscous', icon: '🌾', common: false },
                    { id: 'piadina', name: 'Piadina / Wrap / Tortilla', icon: '🌮', common: false },
                    { id: 'biscotti', name: 'Savoiardi / Biscotti secchi', icon: '🍪', common: false }
                ]
            },
            {
                id: 'verdure',
                title: '🥦 Verdure & Ortaggi Freschi',
                items: [
                    { id: 'zucchine', name: 'Zucchine', icon: '🥒', common: true },
                    { id: 'pomodori', name: 'Pomodori / Passata di pomodoro', icon: '🍅', common: true },
                    { id: 'spinaci', name: 'Spinaci / Erbette', icon: '🥬', common: true },
                    { id: 'melanzane', name: 'Melanzane', icon: '🍆', common: false },
                    { id: 'zucca', name: 'Zucca', icon: '🎃', common: false },
                    { id: 'funghi', name: 'Funghi (Porcini o Champignon)', icon: '🍄', common: false },
                    { id: 'avocado', name: 'Avocado', icon: '🥑', common: true },
                    { id: 'broccoli', name: 'Broccoli / Cavolfiore', icon: '🥦', common: false },
                    { id: 'rucola', name: 'Rucola / Insalata mista', icon: '🥗', common: false },
                    { id: 'peperoni', name: 'Peperoni / Carote / Cipolla', icon: '🥕', common: false }
                ]
            },
            {
                id: 'frutta',
                title: '🍓 Frutta Fresca & Frutta Secca',
                items: [
                    { id: 'banana', name: 'Banane', icon: '🍌', common: true },
                    { id: 'mele', name: 'Mele / Pere', icon: '🍎', common: true },
                    { id: 'frutti di bosco', name: 'Frutti di bosco / Fragole', icon: '🍓', common: true },
                    { id: 'limone', name: 'Limoni / Arance', icon: '🍋', common: false },
                    { id: 'burro d\'arachidi', name: 'Burro d\'Arachidi / Crema 100%', icon: '🥜', common: true },
                    { id: 'mandorle', name: 'Mandorle / Noci / Nocciole', icon: '🌰', common: true },
                    { id: 'pistacchi', name: 'Pistacchi / Granella di pistacchio', icon: '🟢', common: false },
                    { id: 'cocco', name: 'Cocco rapè / Farina di cocco', icon: '🥥', common: false }
                ]
            },
            {
                id: 'dispensa',
                title: '🍫 Dispensa, Dolci & Condimenti',
                items: [
                    { id: 'cioccolato fondente', name: 'Cioccolato Fondente / Gocce', icon: '🍫', common: true },
                    { id: 'cacao', name: 'Cacao Amaro in polvere', icon: '🍫', common: true },
                    { id: 'miele', name: 'Miele / Sciroppo d\'acero / Eritritolo', icon: '🍯', common: true },
                    { id: 'zucchero', name: 'Zucchero (bianco o di canna)', icon: '🍬', common: false },
                    { id: 'caffe', name: 'Caffè Espresso', icon: '☕', common: true },
                    { id: 'marmellata', name: 'Marmellata / Confettura', icon: '🍓', common: false },
                    { id: 'proteine in polvere', name: 'Proteine in polvere (Whey/Vegan)', icon: '💪', common: false },
                    { id: 'olio evo', name: 'Olio Extravergine d\'Oliva', icon: '🫒', common: true }
                ]
            }
        ];

        // -----------------------------------------------------------
        // 2. RICETTARIO COMPLETO (RICETTE DETTAGLIATE: FIT & CLASSICHE, DOLCI & SALATE)
        // Ogni ricetta include anche 'swapNote' per trasformarla al volo da Fit a Classica e viceversa!
        // -----------------------------------------------------------
        const INITIAL_RECIPES = [
            // ================= DOLCI FIT (COLAZIONE, SNACK, DESSERT) =================
            {
                id: 'df-1',
                title: 'Pancake Proteici Soffici Banana e Avena',
                taste: 'dolce',
                style: 'fit',
                meal: 'colazione',
                time: 10,
                servings: 1,
                kcal: 365,
                macros: { p: 26, c: 48, f: 7 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🥞',
                gradient: 'from-amber-500 to-orange-600',
                keyIngredients: ['avena', 'banana', 'uova', 'yogurt greco'],
                ingredients: [
                    { name: 'Fiocchi d\'avena (o farina d\'avena)', qty: 50, unit: 'g', key: 'avena' },
                    { name: 'Albume d\'uovo (o 1 uovo intero + 50g albume)', qty: 120, unit: 'g', key: 'uova' },
                    { name: 'Banana matura schiacciata', qty: 80, unit: 'g', key: 'banana' },
                    { name: 'Yogurt greco 0%', qty: 50, unit: 'g', key: 'yogurt greco' },
                    { name: 'Cannella e 1 pizzico di bicarbonato/lievito', qty: 3, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Schiaccia la banana matura con una forchetta o frullala insieme all\'albume, lo yogurt greco e la farina/fiocchi d\'avena fino a ottenere una pastella liscia.',
                    'Scalda una padella antiaderente a fuoco medio-basso e versa 2-3 cucchiaiate di impasto formando i pancake.',
                    'Cuoci per circa 2 minuti finché compaiono le bollicine in superficie, poi gira e cuoci 1 altro minuto.',
                    'Servi caldi con frutti di bosco, un cucchiaino di burro d\'arachidi o un filo di miele.'
                ],
                swapNote: 'Versione Classica: sostituisci l\'albume con 1 uovo intero, usa farina 00, 100ml di latte intero e 15g di burro fuso (+120 kcal).',
                airfryerNote: 'Puoi cuocere l\'impasto anche in uno stampino da forno in Friggitrice ad Aria a 175°C per 11 minuti (effetto Baked Pancake).'
            },
            {
                id: 'df-2',
                title: 'Tiramisù Fit Cremoso allo Yogurt Greco',
                taste: 'dolce',
                style: 'fit',
                meal: 'dessert',
                time: 10,
                servings: 1,
                kcal: 310,
                macros: { p: 24, c: 38, f: 6 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '☕',
                gradient: 'from-stone-600 to-amber-800',
                keyIngredients: ['yogurt greco', 'ricotta', 'caffe', 'cacao', 'pane'],
                ingredients: [
                    { name: 'Yogurt greco 0% (o 2%)', qty: 150, unit: 'g', key: 'yogurt greco' },
                    { name: 'Ricotta vaccina light', qty: 60, unit: 'g', key: 'ricotta' },
                    { name: 'Fette biscottate integrali (o Pavesini/Savoiardi)', qty: 35, unit: 'g', key: 'pane' },
                    { name: 'Caffè espresso amaro freddo', qty: 60, unit: 'ml', key: 'caffe' },
                    { name: 'Miele o Eritritolo', qty: 10, unit: 'g', key: 'miele' },
                    { name: 'Cacao amaro in polvere', qty: 6, unit: 'g', key: 'cacao' }
                ],
                steps: [
                    'Lavora a crema lo yogurt greco con la ricotta e il dolcificante scelto (miele o eritritolo) fino a eliminare ogni grumo.',
                    'Inzuppa rapidamente le fette biscottate (o i biscotti) nel caffè espresso freddo.',
                    'Alterna in una coppa o bicchiere uno strato di base inzuppata e uno strato abbondante di crema.',
                    'Spolvera con cacao amaro setacciato e lascia riposare in frigo almeno 30 minuti prima di gustare.'
                ],
                swapNote: 'Versione Classica: sostituisci yogurt greco e ricotta con 120g di Mascarpone montato con 1 tuorlo e 25g di zucchero (+240 kcal).'
            },
            {
                id: 'df-3',
                title: 'Porridge Overnight Cacao, Banana e Burro d\'Arachidi',
                taste: 'dolce',
                style: 'fit',
                meal: 'colazione',
                time: 5,
                servings: 1,
                kcal: 390,
                macros: { p: 21, c: 46, f: 13 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🥣',
                gradient: 'from-amber-700 to-yellow-600',
                keyIngredients: ['avena', 'latte', 'yogurt greco', 'cacao', 'burro d\'arachidi'],
                ingredients: [
                    { name: 'Fiocchi d\'avena piccoli', qty: 45, unit: 'g', key: 'avena' },
                    { name: 'Latte (o bevanda di soia/mandorla)', qty: 100, unit: 'ml', key: 'latte' },
                    { name: 'Yogurt greco 0%', qty: 100, unit: 'g', key: 'yogurt greco' },
                    { name: 'Cacao amaro in polvere', qty: 8, unit: 'g', key: 'cacao' },
                    { name: 'Burro d\'arachidi 100%', qty: 15, unit: 'g', key: 'burro d\'arachidi' }
                ],
                steps: [
                    'In un vasetto o tazza unisci i fiocchi d\'avena, il cacao amaro e il latte mescolando bene.',
                    'Puoi cuocerlo 2 minuti al microonde/pentolino per averlo caldo subito, oppure lasciarlo in frigo tutta la notte.',
                    'Aggiungi sopra lo strato cremoso di yogurt greco e completa con il burro d\'arachidi a filo.'
                ],
                swapNote: 'Versione Ricca: aggiungi 15g di gocce di cioccolato fondente e 1 cucchiaino di sciroppo d\'acero.'
            },
            {
                id: 'df-4',
                title: 'Mug Cake Proteica al Cioccolato dal Cuore Caldo',
                taste: 'dolce',
                style: 'fit',
                meal: 'snack',
                time: 5,
                servings: 1,
                kcal: 330,
                macros: { p: 22, c: 34, f: 11 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🍫',
                gradient: 'from-rose-700 to-amber-900',
                keyIngredients: ['avena', 'cacao', 'uova', 'latte', 'cioccolato fondente'],
                ingredients: [
                    { name: 'Farina d\'avena (o farina 00)', qty: 40, unit: 'g', key: 'avena' },
                    { name: 'Cacao amaro in polvere', qty: 10, unit: 'g', key: 'cacao' },
                    { name: 'Albume d\'uovo (o 1 uovo intero)', qty: 80, unit: 'g', key: 'uova' },
                    { name: 'Latte o bevanda vegetale', qty: 50, unit: 'ml', key: 'latte' },
                    { name: 'Cioccolato fondente 85% (per il cuore)', qty: 15, unit: 'g', key: 'cioccolato fondente' },
                    { name: 'Miele o dolcificante + 1/2 cucchiaino lievito', qty: 10, unit: 'g', key: 'miele' }
                ],
                steps: [
                    'Mescola direttamente in una tazza capiente la farina d\'avena, il cacao, il dolcificante, il lievito, l\'albume e il latte.',
                    'Affonda al centro dell\'impasto i 2 quadretti di cioccolato fondente.',
                    'Cuoci in microonde alla massima potenza (750-800W) per 90-110 secondi, oppure in Friggitrice ad Aria a 180°C per 9 minuti.'
                ],
                airfryerNote: 'Nella tazza adatta (ceramica bassa) cuoci a 160°C per 6-7 minuti: il centro resta morbido.',
                swapNote: 'Versione Classica: usa 25g di burro fuso e 25g di zucchero per un tortino da ristorante.'
            },
            {
                id: 'df-5',
                title: 'Cheesecake Fit in Bicchiere ai Frutti di Bosco',
                taste: 'dolce',
                style: 'fit',
                meal: 'dessert',
                time: 10,
                servings: 1,
                kcal: 295,
                macros: { p: 20, c: 33, f: 8 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🍓',
                gradient: 'from-pink-500 to-rose-600',
                keyIngredients: ['yogurt greco', 'formaggio spalmabile', 'frutti di bosco', 'avena'],
                ingredients: [
                    { name: 'Yogurt greco 0%', qty: 130, unit: 'g', key: 'yogurt greco' },
                    { name: 'Formaggio spalmabile light (o Ricotta)', qty: 50, unit: 'g', key: 'formaggio spalmabile' },
                    { name: 'Biscotti secchi integrali o Avena tostata', qty: 30, unit: 'g', key: 'avena' },
                    { name: 'Frutti di bosco freschi o caldi', qty: 80, unit: 'g', key: 'frutti di bosco' },
                    { name: 'Miele', qty: 10, unit: 'g', key: 'miele' }
                ],
                steps: [
                    'Sbriciola i biscotti o tosta i fiocchi d\'avena sul fondo di un bicchiere.',
                    'Amalgama lo yogurt greco con il formaggio spalmabile e metà del miele, poi versalo sulla base.',
                    'Scalda i frutti di bosco in un pentolino per 2 minuti con un cucchiaio d\'acqua per creare una coulis naturale e versala in superficie.'
                ],
                swapNote: 'Versione Classica: aggiungi 15g di burro fuso nella base di biscotti e usa panna fresca montata nella crema.'
            },
            {
                id: 'df-6',
                title: 'Crepes Proteiche Sottili con Ricotta, Mela e Cannella',
                taste: 'dolce',
                style: 'fit',
                meal: 'colazione',
                time: 12,
                servings: 1,
                kcal: 350,
                macros: { p: 25, c: 42, f: 8 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🍏',
                gradient: 'from-emerald-500 to-teal-600',
                keyIngredients: ['uova', 'farina', 'ricotta', 'mele'],
                ingredients: [
                    { name: 'Albume d\'uovo (o 2 uova intere)', qty: 140, unit: 'g', key: 'uova' },
                    { name: 'Farina d\'avena o integrale', qty: 40, unit: 'g', key: 'farina' },
                    { name: 'Ricotta vaccina', qty: 70, unit: 'g', key: 'ricotta' },
                    { name: 'Mela tagliata a dadini', qty: 120, unit: 'g', key: 'mele' },
                    { name: 'Cannella e 1 cucchiaino di miele', qty: 8, unit: 'g', key: 'miele' }
                ],
                steps: [
                    'Sbatti con una frusta gli albumi e la farina (aggiungendo 2 cucchiai d\'acqua o latte se serve) per ottenere una pastella fluida.',
                    'Cuoci 2 crepes sottili in padella antiaderente ben calda (1 minuto per lato).',
                    'Appassici i dadini di mela in padella o al microonde per 2 minuti con cannella, poi farcisci le crepes con ricotta e mele calde.'
                ],
                swapNote: 'Versione Classica: farcisci con crema spalmabile alle nocciole o marmellata.'
            },
            {
                id: 'df-7',
                title: 'Banana Bread Fit Soffice Senza Burro né Zucchero',
                taste: 'dolce',
                style: 'fit',
                meal: 'colazione',
                time: 35,
                servings: 6,
                kcal: 220,
                macros: { p: 9, c: 32, f: 6 },
                tags: ['vegetariano'],
                emoji: '🍌',
                gradient: 'from-amber-600 to-orange-700',
                keyIngredients: ['banana', 'avena', 'uova', 'yogurt greco', 'cioccolato fondente'],
                ingredients: [
                    { name: 'Banane ben mature', qty: 260, unit: 'g', key: 'banana' },
                    { name: 'Farina d\'avena o integrale', qty: 180, unit: 'g', key: 'avena' },
                    { name: 'Uova intere', qty: 2, unit: 'pz', key: 'uova' },
                    { name: 'Yogurt greco 0%', qty: 120, unit: 'g', key: 'yogurt greco' },
                    { name: 'Gocce di cioccolato fondente + Noci', qty: 50, unit: 'g', key: 'cioccolato fondente' },
                    { name: 'Lievito per dolci (1 bustina) + Cannella', qty: 16, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Schiaccia le banane mature a crema e uniscile alle uova e allo yogurt greco.',
                    'Incorpora la farina, la cannella, il lievito e infine le gocce di cioccolato fondente.',
                    'Versa in uno stampo da plumcake foderato con carta forno e cuoci a 180°C per 30-35 minuti (perfetto per 6 colazioni della settimana!).'
                ],
                airfryerNote: 'In stampo da plumcake piccolo a 150°C per 30-35 minuti, coperto con carta forno negli ultimi 10.',
                swapNote: 'Versione Classica: aggiungi 80g di burro morbido e 80g di zucchero di canna.'
            },
            {
                id: 'df-8',
                title: 'Mousse Fit Cioccolato e Avocado (3 Ingredienti)',
                taste: 'dolce',
                style: 'fit',
                meal: 'dessert',
                time: 5,
                servings: 1,
                kcal: 275,
                macros: { p: 14, c: 22, f: 15 },
                tags: ['low-carb', 'vegetariano', 'senza-glutine', 'rapida'],
                emoji: '🥑',
                gradient: 'from-emerald-700 to-stone-800',
                keyIngredients: ['avocado', 'cacao', 'yogurt greco', 'miele'],
                ingredients: [
                    { name: 'Polpa di avocado maturo', qty: 70, unit: 'g', key: 'avocado' },
                    { name: 'Yogurt greco (o latte di cocco)', qty: 100, unit: 'g', key: 'yogurt greco' },
                    { name: 'Cacao amaro in polvere', qty: 15, unit: 'g', key: 'cacao' },
                    { name: 'Miele o sciroppo d\'acero', qty: 15, unit: 'g', key: 'miele' }
                ],
                steps: [
                    'Inserisci nel mixer l\'avocado maturo, lo yogurt greco, il cacao amaro e il miele.',
                    'Frulla per 60 secondi fino a ottenere una mousse vellutata e densissima (il sapore dell\'avocado scompare del tutto!).',
                    'Servi in coppetta con granella di pistacchi o mandorle.'
                ],
                swapNote: 'Versione Senza Lattosio: usa yogurt di soia o 60ml di latte di cocco in lattina.'
            },
            {
                id: 'df-9',
                title: 'Biscotti Fit Morbidi Mela, Avena e Mandorle',
                taste: 'dolce',
                style: 'fit',
                meal: 'snack',
                time: 18,
                servings: 2,
                kcal: 245,
                macros: { p: 8, c: 34, f: 8 },
                tags: ['vegetariano', 'senza-lattosio'],
                emoji: '🍪',
                gradient: 'from-orange-500 to-amber-600',
                keyIngredients: ['mele', 'avena', 'mandorle', 'uova'],
                ingredients: [
                    { name: 'Fiocchi d\'avena', qty: 90, unit: 'g', key: 'avena' },
                    { name: 'Mela grattugiata', qty: 130, unit: 'g', key: 'mele' },
                    { name: 'Uovo intero', qty: 1, unit: 'pz', key: 'uova' },
                    { name: 'Mandorle tritate', qty: 25, unit: 'g', key: 'mandorle' },
                    { name: 'Miele e cannella', qty: 15, unit: 'g', key: 'miele' }
                ],
                steps: [
                    'Grattugia la mela con una grattugia a fori larghi e uniscila in ciotola a fiocchi d\'avena, uovo, mandorle, miele e cannella.',
                    'Forma 6-8 dischetti su una teglia con carta forno.',
                    'Cuoci in forno a 180°C per 15 minuti (o in Friggitrice ad Aria a 175°C per 10 minuti).'
                ],
                airfryerNote: 'Disponi i biscotti su carta forno forata e cuoci a 160°C per 8-9 minuti.',
                swapNote: 'Aggiungi uvetta o gocce di cioccolato fondente per renderli ancora più golosi.'
            },
            {
                id: 'df-10',
                title: 'Tartufini Energetici Cocco, Ricotta e Cacao (Senza Cottura)',
                taste: 'dolce',
                style: 'fit',
                meal: 'snack',
                time: 8,
                servings: 1,
                kcal: 260,
                macros: { p: 13, c: 16, f: 16 },
                tags: ['low-carb', 'vegetariano', 'senza-glutine', 'rapida'],
                emoji: '🥥',
                gradient: 'from-cyan-600 to-blue-700',
                keyIngredients: ['ricotta', 'cocco', 'cacao', 'miele'],
                ingredients: [
                    { name: 'Ricotta vaccina ben scolata', qty: 100, unit: 'g', key: 'ricotta' },
                    { name: 'Cocco rapè (farina di cocco disidratato)', qty: 30, unit: 'g', key: 'cocco' },
                    { name: 'Cacao amaro (o cioccolato fuso)', qty: 10, unit: 'g', key: 'cacao' },
                    { name: 'Miele o eritritolo', qty: 10, unit: 'g', key: 'miele' }
                ],
                steps: [
                    'Lavora con una forchetta la ricotta insieme al cocco rapè e al dolcificante fino a ottenere un composto modellabile.',
                    'Forma 5-6 palline con le mani e rotolale nel cacao amaro o nel cocco.',
                    'Riponi in frigo per 15 minuti: ottime come spuntino spezza-fame o dessert post-cena.'
                ],
                swapNote: 'Versione Classica: inserisci una nocciola intera al centro di ogni tartufino.'
            },
            {
                id: 'df-11',
                title: 'French Toast Proteico Dorato ai Frutti Rossi',
                taste: 'dolce',
                style: 'fit',
                meal: 'colazione',
                time: 10,
                servings: 1,
                kcal: 340,
                macros: { p: 24, c: 42, f: 7 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🍞',
                gradient: 'from-rose-500 to-amber-600',
                keyIngredients: ['pane', 'uova', 'latte', 'yogurt greco', 'frutti di bosco'],
                ingredients: [
                    { name: 'Pane integrale in cassetta (2-3 fette)', qty: 70, unit: 'g', key: 'pane' },
                    { name: 'Albume d\'uovo (o 1 uovo + albume)', qty: 120, unit: 'g', key: 'uova' },
                    { name: 'Latte e cannella', qty: 30, unit: 'ml', key: 'latte' },
                    { name: 'Yogurt greco 0% (per guarnire)', qty: 60, unit: 'g', key: 'yogurt greco' },
                    { name: 'Frutti di bosco caldi', qty: 70, unit: 'g', key: 'frutti di bosco' }
                ],
                steps: [
                    'Sbatti in un piatto fondo l\'albume con il latte e una generosa spolverata di cannella.',
                    'Imbevi le fette di pane su entrambi i lati e rosolale in padella antiaderente ben calda finché sono dorate.',
                    'Impiatta con un ciuffo di yogurt greco e i frutti di bosco.'
                ],
                airfryerNote: 'Passa le fette nell\'uovo e cuocile a 180°C per 6 minuti, girandole a metà.',
                swapNote: 'Versione Classica: rosola il pane in 15g di burro e completa con sciroppo d\'acero.'
            },

            // ================= DOLCI CLASSICHE (TRADIZIONE & COMFORT) =================
            {
                id: 'dc-1',
                title: 'Tiramisù Classico Tradizionale al Mascarpone',
                taste: 'dolce',
                style: 'classica',
                meal: 'dessert',
                time: 20,
                servings: 4,
                kcal: 490,
                macros: { p: 10, c: 44, f: 30 },
                tags: ['vegetariano'],
                emoji: '🍰',
                gradient: 'from-amber-800 to-stone-900',
                keyIngredients: ['mascarpone', 'uova', 'biscotti', 'caffe', 'cacao', 'zucchero'],
                ingredients: [
                    { name: 'Mascarpone fresco', qty: 250, unit: 'g', key: 'mascarpone' },
                    { name: 'Savoiardi', qty: 150, unit: 'g', key: 'biscotti' },
                    { name: 'Uova freschissime', qty: 3, unit: 'pz', key: 'uova' },
                    { name: 'Zucchero semolato', qty: 60, unit: 'g', key: 'zucchero' },
                    { name: 'Caffè della moka freddo', qty: 200, unit: 'ml', key: 'caffe' },
                    { name: 'Cacao amaro per spolverare', qty: 15, unit: 'g', key: 'cacao' }
                ],
                steps: [
                    'Separa i tuorli dagli albumi e monta i tuorli con lo zucchero fino a ottenere una spuma chiara e gonfia.',
                    'Incorpora il mascarpone ai tuorli con movimenti delicati, poi aggiungi gli albumi montati a neve.',
                    'Inzuppa velocemente i savoiardi nel caffè e componi due strati alternati di biscotti e crema al mascarpone.',
                    'Completa con cacao amaro prima di servire.'
                ],
                swapNote: 'Versione Fit: sostituisci il mascarpone con 200g di yogurt greco + 50g di ricotta per dimezzare le calorie!'
            },
            {
                id: 'dc-2',
                title: 'Tortino al Cioccolato dal Cuore Morbido Fondente',
                taste: 'dolce',
                style: 'classica',
                meal: 'dessert',
                time: 18,
                servings: 2,
                kcal: 440,
                macros: { p: 8, c: 38, f: 28 },
                tags: ['vegetariano'],
                emoji: '🌋',
                gradient: 'from-stone-800 to-neutral-950',
                keyIngredients: ['cioccolato fondente', 'burro', 'uova', 'zucchero', 'farina'],
                ingredients: [
                    { name: 'Cioccolato fondente di qualità', qty: 100, unit: 'g', key: 'cioccolato fondente' },
                    { name: 'Burro', qty: 60, unit: 'g', key: 'burro' },
                    { name: 'Uova intere', qty: 2, unit: 'pz', key: 'uova' },
                    { name: 'Zucchero', qty: 45, unit: 'g', key: 'zucchero' },
                    { name: 'Farina 00', qty: 25, unit: 'g', key: 'farina' }
                ],
                steps: [
                    'Fondi a bagnomaria o in microonde il cioccolato fondente insieme al burro.',
                    'Monta le uova con lo zucchero, unisci il cioccolato fuso tiepido e infine la farina setacciata.',
                    'Versa in 2 pirottini imburrati e infarinati e cuoci in forno statico già caldo a 200°C per 11-12 minuti esatti.'
                ],
                airfryerNote: 'Pirottini in alluminio a 180°C per 8 minuti: fuori cotto, cuore fondente.',
                swapNote: 'Versione Fit: vedi la Mug Cake Proteica al Cioccolato senza burro (330 kcal).'
            },
            {
                id: 'dc-3',
                title: 'Crostata Classica di Pasta Frolla alla Confettura',
                taste: 'dolce',
                style: 'classica',
                meal: 'colazione',
                time: 40,
                servings: 6,
                kcal: 385,
                macros: { p: 6, c: 56, f: 15 },
                tags: ['vegetariano'],
                emoji: '🥧',
                gradient: 'from-amber-500 to-rose-600',
                keyIngredients: ['farina', 'burro', 'uova', 'zucchero', 'marmellata'],
                ingredients: [
                    { name: 'Farina 00', qty: 250, unit: 'g', key: 'farina' },
                    { name: 'Burro freddo a tocchetti', qty: 110, unit: 'g', key: 'burro' },
                    { name: 'Zucchero', qty: 90, unit: 'g', key: 'zucchero' },
                    { name: 'Uova (1 intero + 1 tuorlo)', qty: 2, unit: 'pz', key: 'uova' },
                    { name: 'Confettura di frutta a scelta + scorza di limone', qty: 220, unit: 'g', key: 'marmellata' }
                ],
                steps: [
                    'Sabbiare rapidamente la farina con il burro freddo, poi unire zucchero, uova e scorza di limone grattugiata formando un panetto liscio.',
                    'Stendi 2/3 della frolla nello stampo, bucherella il fondo e distribuisci la confettura.',
                    'Decora con le classiche losanghe di pasta frolla e cuoci a 180°C per 30-35 minuti.'
                ],
                swapNote: 'Versione Fit: prepara una Frolla all\'Olio e Yogurt Greco usando confettura 100% frutta senza zuccheri aggiunti (-110 kcal a fetta).'
            },
            {
                id: 'dc-4',
                title: 'Torta Soffice di Mele della Tradizione',
                taste: 'dolce',
                style: 'classica',
                meal: 'colazione',
                time: 45,
                servings: 6,
                kcal: 340,
                macros: { p: 6, c: 52, f: 12 },
                tags: ['vegetariano'],
                emoji: '🍎',
                gradient: 'from-yellow-500 to-amber-600',
                keyIngredients: ['mele', 'farina', 'uova', 'burro', 'latte', 'zucchero'],
                ingredients: [
                    { name: 'Mele Golden a fettine sottili', qty: 450, unit: 'g', key: 'mele' },
                    { name: 'Farina 00', qty: 200, unit: 'g', key: 'farina' },
                    { name: 'Uova intere', qty: 2, unit: 'pz', key: 'uova' },
                    { name: 'Zucchero', qty: 110, unit: 'g', key: 'zucchero' },
                    { name: 'Burro fuso + Latte (80ml)', qty: 60, unit: 'g', key: 'burro' },
                    { name: 'Lievito per dolci + scorza di limone', qty: 16, unit: 'g', key: 'limone' }
                ],
                steps: [
                    'Monta le uova con lo zucchero fino a renderle spumose, poi aggiungi burro fuso tiepido, latte e scorza di limone.',
                    'Incorpora la farina setacciata con il lievito e metà delle mele a fettine.',
                    'Versa in tortiera, disponi le restanti mele a raggiera in superficie e cuoci a 180°C per 35-40 minuti.'
                ],
                swapNote: 'Versione Fit: sostituisci il burro con 120g di yogurt greco e riduci lo zucchero a 50g di eritritolo o miele.'
            },
            {
                id: 'dc-5',
                title: 'Crepes Dolci Classiche Farcite con Nocciole e Cacao',
                taste: 'dolce',
                style: 'classica',
                meal: 'dessert',
                time: 15,
                servings: 2,
                kcal: 410,
                macros: { p: 10, c: 50, f: 19 },
                tags: ['vegetariano', 'rapida'],
                emoji: '🥞',
                gradient: 'from-amber-600 to-stone-700',
                keyIngredients: ['farina', 'latte', 'uova', 'burro', 'mandorle'],
                ingredients: [
                    { name: 'Farina 00', qty: 80, unit: 'g', key: 'farina' },
                    { name: 'Latte intero', qty: 160, unit: 'ml', key: 'latte' },
                    { name: 'Uovo intero', qty: 1, unit: 'pz', key: 'uova' },
                    { name: 'Burro fuso', qty: 15, unit: 'g', key: 'burro' },
                    { name: 'Crema spalmabile alle nocciole e granella', qty: 45, unit: 'g', key: 'mandorle' }
                ],
                steps: [
                    'Sbatti l\'uovo con la farina e aggiungi a filo il latte e il burro fuso evitando grumi.',
                    'Cuoci un mestolo di pastella alla volta su una crepiera calda per 1 minuto per lato.',
                    'Farcisci ancora calde con la crema alle nocciole e piega a ventaglio.'
                ],
                swapNote: 'Versione Fit: usa crema 100% nocciole tostate + cacao amaro e yogurt greco.'
            },
            {
                id: 'dc-6',
                title: 'Panna Cotta Vellutata ai Frutti di Bosco',
                taste: 'dolce',
                style: 'classica',
                meal: 'dessert',
                time: 15,
                servings: 2,
                kcal: 360,
                macros: { p: 5, c: 28, f: 25 },
                tags: ['vegetariano', 'senza-glutine', 'rapida'],
                emoji: '🍮',
                gradient: 'from-rose-400 to-pink-600',
                keyIngredients: ['mascarpone', 'latte', 'zucchero', 'frutti di bosco'],
                ingredients: [
                    { name: 'Panna fresca liquida', qty: 200, unit: 'ml', key: 'mascarpone' },
                    { name: 'Latte intero', qty: 60, unit: 'ml', key: 'latte' },
                    { name: 'Zucchero', qty: 35, unit: 'g', key: 'zucchero' },
                    { name: 'Frutti di bosco per la salsa', qty: 100, unit: 'g', key: 'frutti di bosco' },
                    { name: 'Gelatina in fogli (4g) + vaniglia', qty: 4, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Scalda panna, latte, zucchero e vaniglia senza raggiungere il bollore, poi sciogli dentro la gelatina precedentemente ammollata in acqua fredda.',
                    'Versa negli stampini e fai rassodare in frigorifero per almeno 3 ore.',
                    'Servi con salsa tiepida di frutti di bosco.'
                ],
                swapNote: 'Versione Fit: sostituisci metà della panna con yogurt greco 2% per una Panna Cotta Yogurt-Fit proteica.'
            },
            {
                id: 'dc-7',
                title: 'Ciambellone Soffice Bicolore da Credenza (con Ricotta)',
                taste: 'dolce',
                style: 'classica',
                meal: 'colazione',
                time: 40,
                servings: 8,
                kcal: 315,
                macros: { p: 8, c: 44, f: 12 },
                tags: ['vegetariano'],
                emoji: '🍩',
                gradient: 'from-amber-500 to-stone-700',
                keyIngredients: ['farina', 'ricotta', 'uova', 'zucchero', 'cacao'],
                ingredients: [
                    { name: 'Farina 00', qty: 250, unit: 'g', key: 'farina' },
                    { name: 'Ricotta vaccina morbida', qty: 250, unit: 'g', key: 'ricotta' },
                    { name: 'Uova intere', qty: 3, unit: 'pz', key: 'uova' },
                    { name: 'Zucchero', qty: 140, unit: 'g', key: 'zucchero' },
                    { name: 'Cacao amaro + 1 bustina di lievito', qty: 25, unit: 'g', key: 'cacao' }
                ],
                steps: [
                    'Monta le uova con lo zucchero e incorpora la ricotta (che sostituisce il burro rendendo l\'impasto morbidissimo per giorni!).',
                    'Aggiungi farina e lievito setacciati, versa 2/3 dell\'impasto nello stampo a ciambella.',
                    'Aggiungi il cacao al restante 1/3 di impasto, versalo sopra creando l\'effetto marmorizzato e inforna a 180°C per 35 minuti.'
                ],
                swapNote: 'Già più leggero dei classici ciambelloni al burro grazie alla ricotta nell\'impasto!'
            },
            {
                id: 'dc-8',
                title: 'Biscotti Gocciole Fatti in Casa Croccanti',
                taste: 'dolce',
                style: 'classica',
                meal: 'colazione',
                time: 25,
                servings: 6,
                kcal: 330,
                macros: { p: 6, c: 45, f: 14 },
                tags: ['vegetariano'],
                emoji: '🍪',
                gradient: 'from-yellow-600 to-amber-800',
                keyIngredients: ['farina', 'burro', 'uova', 'zucchero', 'cioccolato fondente'],
                ingredients: [
                    { name: 'Farina 00', qty: 240, unit: 'g', key: 'farina' },
                    { name: 'Burro morbido', qty: 80, unit: 'g', key: 'burro' },
                    { name: 'Zucchero', qty: 75, unit: 'g', key: 'zucchero' },
                    { name: 'Uovo intero', qty: 1, unit: 'pz', key: 'uova' },
                    { name: 'Gocce di cioccolato fondente', qty: 70, unit: 'g', key: 'cioccolato fondente' }
                ],
                steps: [
                    'Impasta velocemente farina, burro, zucchero, uovo e un pizzico di lievito, poi unisci le gocce di cioccolato.',
                    'Stendi l\'impasto a 7mm di spessore e ritaglia la classica forma a goccia.',
                    'Inforna a 180°C per 13-15 minuti finché i bordi sono dorati.'
                ],
                swapNote: 'Versione Fit: sostituisci il burro con 50ml di olio di semi o cocco e usa farina integrale.'
            },

            // ================= SALATE FIT (PRIMI, SECONDI, PIATTI UNICI, SNACK) =================
            {
                id: 'sf-1',
                title: 'Poke Bowl Fit di Salmone, Riso Basmati e Avocado',
                taste: 'salato',
                style: 'fit',
                meal: 'pranzo',
                time: 15,
                servings: 1,
                kcal: 485,
                macros: { p: 32, c: 52, f: 16 },
                tags: ['high-protein', 'senza-glutine', 'senza-lattosio', 'rapida'],
                emoji: '🍣',
                gradient: 'from-emerald-600 to-teal-700',
                keyIngredients: ['salmone', 'riso', 'avocado', 'zucchine'],
                ingredients: [
                    { name: 'Salmone fresco a cubetti (o affumicato)', qty: 130, unit: 'g', key: 'salmone' },
                    { name: 'Riso Basmati', qty: 70, unit: 'g', key: 'riso' },
                    { name: 'Avocado a fettine', qty: 50, unit: 'g', key: 'avocado' },
                    { name: 'Zucchine julienne o cetriolo', qty: 100, unit: 'g', key: 'zucchine' },
                    { name: 'Salsa di soia a ridotto contenuto di sale + sesamo', qty: 10, unit: 'ml', key: 'dispensa' }
                ],
                steps: [
                    'Cuoci il riso basmati per assorbimento (10 minuti) e lascialo intiepidire con qualche goccia di succo di limone.',
                    'Scotta i cubetti di salmone in padella antiaderente per 3 minuti (oppure usalo affumicato/abbattuto).',
                    'Componi la bowl con la base di riso, il salmone, l\'avocado e le zucchine croccanti.'
                ],
                swapNote: 'Versione Low-Carb: sostituisci metà del riso con riso di cavolfiore saltato in padella (-110 kcal).'
            },
            {
                id: 'sf-2',
                title: 'Straccetti di Pollo Cremosi allo Yogurt Greco, Zucchine e Curry',
                taste: 'salato',
                style: 'fit',
                meal: 'secondo',
                time: 15,
                servings: 1,
                kcal: 360,
                macros: { p: 44, c: 12, f: 14 },
                tags: ['high-protein', 'low-carb', 'senza-glutine', 'rapida'],
                emoji: '🍗',
                gradient: 'from-amber-500 to-emerald-600',
                keyIngredients: ['pollo', 'yogurt greco', 'zucchine', 'olio evo'],
                ingredients: [
                    { name: 'Petto di pollo a bocconcini', qty: 160, unit: 'g', key: 'pollo' },
                    { name: 'Zucchine tagliate a rondelle sottili', qty: 180, unit: 'g', key: 'zucchine' },
                    { name: 'Yogurt greco 2%', qty: 70, unit: 'g', key: 'yogurt greco' },
                    { name: 'Olio extravergine d\'oliva', qty: 10, unit: 'g', key: 'olio evo' },
                    { name: 'Curry dolce, curcuma e pepe nero', qty: 3, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Rosola in padella le zucchine con l\'olio extravergine per 4-5 minuti, poi aggiungi i bocconcini di pollo.',
                    'Stempera lo yogurt greco in una tazzina con il curry e 2 cucchiai di acqua tiepida.',
                    'A fine cottura, spegni la fiamma e unisci la crema di yogurt al curry mantecando per ottenere una salsa avvolgente senza panna!'
                ],
                swapNote: 'Versione Piatto Unico: servi accompagnato da 60g di riso basmati o 1 piadina integrale.'
            },
            {
                id: 'sf-3',
                title: 'Filetto di Merluzzo in Crosta Croccante di Pistacchi e Limone',
                taste: 'salato',
                style: 'fit',
                meal: 'secondo',
                time: 18,
                servings: 1,
                kcal: 340,
                macros: { p: 36, c: 10, f: 16 },
                tags: ['high-protein', 'low-carb', 'senza-lattosio'],
                emoji: '🐟',
                gradient: 'from-teal-600 to-emerald-700',
                keyIngredients: ['merluzzo', 'pistacchi', 'pane', 'limone', 'olio evo'],
                ingredients: [
                    { name: 'Filetto di merluzzo (o orata/branzino)', qty: 200, unit: 'g', key: 'merluzzo' },
                    { name: 'Granella di pistacchi non salati', qty: 20, unit: 'g', key: 'pistacchi' },
                    { name: 'Pangrattato integrale', qty: 15, unit: 'g', key: 'pane' },
                    { name: 'Succo e scorza di limone', qty: 10, unit: 'g', key: 'limone' },
                    { name: 'Olio extravergine d\'oliva', qty: 8, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Mescola il pangrattato con la granella di pistacchi, la scorza di limone e un filo d\'olio.',
                    'Spennella il filetto di merluzzo con succo di limone e premi sopra la panatura aromatica.',
                    'Cuoci in forno a 190°C per 15 minuti oppure in Friggitrice ad Aria a 185°C per 11 minuti.'
                ],
                airfryerNote: 'Merluzzo in crosta a 190°C per 10-12 minuti, nessun olio aggiunto oltre a quello della panatura.',
                swapNote: 'Se non hai i pistacchi, puoi usare mandorle tritate o noci con erbe aromatiche.'
            },
            {
                id: 'sf-4',
                title: 'Pasta Integrale (o di Lenticchie) con Crema di Ricotta, Zucchine e Limone',
                taste: 'salato',
                style: 'fit',
                meal: 'pranzo',
                time: 14,
                servings: 1,
                kcal: 430,
                macros: { p: 21, c: 58, f: 12 },
                tags: ['high-protein', 'vegetariano', 'rapida'],
                emoji: '🍝',
                gradient: 'from-lime-600 to-emerald-600',
                keyIngredients: ['pasta', 'ricotta', 'zucchine', 'parmigiano', 'limone'],
                ingredients: [
                    { name: 'Pasta integrale (o pasta di lenticchie/ceci)', qty: 80, unit: 'g', key: 'pasta' },
                    { name: 'Ricotta vaccina', qty: 80, unit: 'g', key: 'ricotta' },
                    { name: 'Zucchine medie', qty: 180, unit: 'g', key: 'zucchine' },
                    { name: 'Parmigiano Reggiano grattugiato', qty: 15, unit: 'g', key: 'parmigiano' },
                    { name: 'Scorza di limone e pepe nero', qty: 3, unit: 'g', key: 'limone' }
                ],
                steps: [
                    'Salta le zucchine tagliate a mezze lune in padella con un goccio d\'acqua e un filo d\'olio finché diventano tenere.',
                    'Lavora la ricotta con il parmigiano, la scorza di limone e un mestolino di acqua di cottura della pasta.',
                    'Scola la pasta al dente nelle zucchine e manteca a fuoco spento con la crema di ricotta.'
                ],
                swapNote: 'Aggiungi 80g di gamberi o salmone affumicato per alzare ulteriormente la quota proteica.'
            },
            {
                id: 'sf-5',
                title: 'Burger Fit di Tacchino e Zucchine con Cuore Filante',
                taste: 'salato',
                style: 'fit',
                meal: 'secondo',
                time: 15,
                servings: 1,
                kcal: 375,
                macros: { p: 42, c: 8, f: 18 },
                tags: ['high-protein', 'low-carb', 'senza-glutine', 'rapida'],
                emoji: '🍔',
                gradient: 'from-orange-600 to-red-600',
                keyIngredients: ['tacchino', 'zucchine', 'mozzarella', 'uova'],
                ingredients: [
                    { name: 'Macinato magro di tacchino o pollo', qty: 160, unit: 'g', key: 'tacchino' },
                    { name: 'Zucchina grattugiata e strizzata', qty: 100, unit: 'g', key: 'zucchine' },
                    { name: 'Mozzarella light a dadini (per il cuore)', qty: 40, unit: 'g', key: 'mozzarella' },
                    { name: 'Erbe aromatiche, sale e pepe', qty: 3, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Impasta il macinato di tacchino con la zucchina grattugiata (che mantiene il burger morbidissimo anche senza grassi!).',
                    'Forma un burger racchiudendo al centro i dadini di mozzarella.',
                    'Cuoci in padella antiaderente con coperchio per 5 minuti per lato, o in Friggitrice ad Aria a 190°C per 10 minuti.'
                ],
                airfryerNote: 'Burger a 190°C per 10 minuti, girandoli a metà; il formaggio va dentro all\'ultimo minuto.',
                swapNote: 'Versione Classica: servi dentro un bun tostato con patate al forno.'
            },
            // ================= SALATI FIT (completati da Claude: il file originale si interrompeva qui) =================
            {
                id: 'sf-6', title: 'Omelette Proteica Soffice con Spinaci, Feta e Pomodorini', taste: 'salato', style: 'fit', meal: 'secondo', time: 10, servings: 1,
                kcal: 325, macros: { p: 28, c: 8, f: 19 }, tags: ['high-protein', 'low-carb', 'vegetariano', 'senza-glutine', 'rapida'], emoji: '🍳',
                gradient: 'from-lime-500 to-green-700', keyIngredients: ['uova', 'spinaci', 'feta', 'pomodori'],
                ingredients: [
                    { name: 'Uova intere', qty: 100, unit: 'g', key: 'uova' },
                    { name: 'Albume d\'uovo', qty: 100, unit: 'g', key: 'uova' },
                    { name: 'Spinaci freschi', qty: 80, unit: 'g', key: 'spinaci' },
                    { name: 'Feta sbriciolata', qty: 30, unit: 'g', key: 'feta' },
                    { name: 'Pomodorini tagliati a metà', qty: 80, unit: 'g', key: 'pomodori' },
                    { name: 'Olio extravergine d\'oliva', qty: 3, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Sbatti uova e albume con sale e pepe.',
                    'Salta gli spinaci in padella con l\'olio per 1 minuto finché appassiscono.',
                    'Versa le uova, abbassa il fuoco e copri: cuoci 4 minuti.',
                    'Aggiungi feta e pomodorini su metà omelette, richiudi a mezzaluna e servi.'
                ],
                swapNote: 'Versione Classica: 3 uova intere, 40g di feta e una fetta di pane casereccio tostato (+170 kcal).'
            },
            {
                id: 'sf-7', title: 'Wrap Integrale di Pollo, Avocado e Yogurt al Limone', taste: 'salato', style: 'fit', meal: 'pranzo', time: 12, servings: 1,
                kcal: 470, macros: { p: 40, c: 38, f: 17 }, tags: ['high-protein', 'rapida'], emoji: '🌯',
                gradient: 'from-emerald-500 to-lime-600', keyIngredients: ['piadina', 'pollo', 'avocado', 'yogurt greco', 'rucola'],
                ingredients: [
                    { name: 'Piadina o tortilla integrale', qty: 60, unit: 'g', key: 'piadina' },
                    { name: 'Petto di pollo a striscioline', qty: 120, unit: 'g', key: 'pollo' },
                    { name: 'Avocado a fettine', qty: 40, unit: 'g', key: 'avocado' },
                    { name: 'Yogurt greco 0% con succo di limone', qty: 60, unit: 'g', key: 'yogurt greco' },
                    { name: 'Rucola', qty: 30, unit: 'g', key: 'rucola' },
                    { name: 'Paprika, sale e pepe', qty: 2, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Cuoci il pollo in padella antiaderente con paprika, sale e pepe per 6-7 minuti.',
                    'Mescola lo yogurt con il succo di limone e un pizzico di sale.',
                    'Scalda la piadina 30 secondi per lato, spalma la salsa e farcisci con rucola, pollo e avocado.',
                    'Arrotola stretto e taglia a metà in diagonale.'
                ],
                swapNote: 'Versione Classica: piadina all\'olio, maionese al posto dello yogurt e scamorza fusa (+190 kcal).'
            },
            {
                id: 'sf-8', title: 'Risotto Fit Zucca e Gamberi Mantecato allo Yogurt', taste: 'salato', style: 'fit', meal: 'pranzo', time: 25, servings: 1,
                kcal: 460, macros: { p: 30, c: 68, f: 7 }, tags: ['senza-glutine', 'high-protein'], emoji: '🦐',
                gradient: 'from-orange-500 to-amber-600', keyIngredients: ['riso', 'zucca', 'gamberi', 'yogurt greco', 'peperoni'],
                ingredients: [
                    { name: 'Riso Carnaroli', qty: 75, unit: 'g', key: 'riso' },
                    { name: 'Zucca a cubetti', qty: 150, unit: 'g', key: 'zucca' },
                    { name: 'Gamberi sgusciati', qty: 120, unit: 'g', key: 'gamberi' },
                    { name: 'Yogurt greco 0% per mantecare', qty: 40, unit: 'g', key: 'yogurt greco' },
                    { name: 'Cipolla tritata', qty: 20, unit: 'g', key: 'peperoni' },
                    { name: 'Olio extravergine d\'oliva', qty: 3, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Appassisci la cipolla con l\'olio e un goccio d\'acqua, aggiungi la zucca e cuoci 5 minuti.',
                    'Tosta il riso 1 minuto, poi porta a cottura aggiungendo brodo vegetale caldo poco alla volta (16-18 minuti).',
                    'A 4 minuti dalla fine unisci i gamberi.',
                    'Spegni e manteca con lo yogurt greco al posto del burro.'
                ],
                swapNote: 'Versione Classica: manteca con 15g di burro e 20g di parmigiano (+170 kcal).'
            },
            {
                id: 'sf-9', title: 'Polpette di Ceci e Tonno al Forno con Salsa allo Yogurt', taste: 'salato', style: 'fit', meal: 'secondo', time: 25, servings: 1,
                kcal: 410, macros: { p: 36, c: 34, f: 13 }, tags: ['high-protein', 'senza-lattosio'], emoji: '🧆',
                gradient: 'from-yellow-500 to-orange-600', keyIngredients: ['ceci', 'tonno', 'uova', 'pane', 'limone'],
                ingredients: [
                    { name: 'Ceci lessati scolati', qty: 120, unit: 'g', key: 'ceci' },
                    { name: 'Tonno al naturale sgocciolato', qty: 80, unit: 'g', key: 'tonno' },
                    { name: 'Albume d\'uovo', qty: 30, unit: 'g', key: 'uova' },
                    { name: 'Pangrattato', qty: 15, unit: 'g', key: 'pane' },
                    { name: 'Scorza di limone, prezzemolo, sale', qty: 3, unit: 'g', key: 'limone' }
                ],
                steps: [
                    'Frulla i ceci con tonno, albume, scorza di limone e prezzemolo fino a un impasto compatto.',
                    'Forma 8 polpette e passale nel pangrattato.',
                    'Cuoci in forno ventilato a 200°C per 18 minuti girandole a metà, oppure in friggitrice ad aria a 190°C per 12 minuti.',
                    'Servi con yogurt greco, limone ed erba cipollina (senza yogurt la ricetta resta senza lattosio).'
                ],
                airfryerNote: 'Polpette spennellate con 1 cucchiaino d\'olio, 190°C per 12 minuti, scuotendo il cestello a metà.',
                swapNote: 'Versione Classica: friggi le polpette in olio di semi e servile con maionese (+230 kcal).'
            },
            {
                id: 'sf-10', title: 'Salmone al Forno con Patate Dolci e Broccoli', taste: 'salato', style: 'fit', meal: 'secondo', time: 25, servings: 1,
                kcal: 520, macros: { p: 34, c: 42, f: 23 }, tags: ['senza-glutine', 'senza-lattosio', 'high-protein'], emoji: '🍣',
                gradient: 'from-orange-400 to-rose-500', keyIngredients: ['salmone', 'patate', 'broccoli', 'limone', 'olio evo'],
                ingredients: [
                    { name: 'Filetto di salmone', qty: 140, unit: 'g', key: 'salmone' },
                    { name: 'Patata dolce a spicchi', qty: 180, unit: 'g', key: 'patate' },
                    { name: 'Cimette di broccoli', qty: 150, unit: 'g', key: 'broccoli' },
                    { name: 'Olio extravergine d\'oliva', qty: 5, unit: 'g', key: 'olio evo' },
                    { name: 'Limone, aneto, sale e pepe', qty: 5, unit: 'g', key: 'limone' }
                ],
                steps: [
                    'Condisci patate dolci e broccoli con olio, sale e pepe e inforna a 200°C per 12 minuti.',
                    'Aggiungi il salmone sulla stessa teglia con fettine di limone e aneto.',
                    'Cuoci altri 12 minuti finché il salmone si sfalda facilmente.'
                ],
                airfryerNote: 'Salmone e patate dolci a cubetti a 190°C per 15 minuti, broccoli negli ultimi 6.',
                swapNote: 'Versione Classica: patate classiche al rosmarino con 15g di olio e salsa olandese (+210 kcal).'
            },
            {
                id: 'sf-11', title: 'Insalata Tiepida di Farro, Lenticchie, Zucchine e Feta', taste: 'salato', style: 'fit', meal: 'pranzo', time: 15, servings: 1,
                kcal: 480, macros: { p: 24, c: 62, f: 15 }, tags: ['vegetariano', 'rapida'], emoji: '🥗',
                gradient: 'from-green-600 to-teal-700', keyIngredients: ['farro', 'lenticchie', 'zucchine', 'feta', 'pomodori'],
                ingredients: [
                    { name: 'Farro perlato (o quinoa)', qty: 60, unit: 'g', key: 'farro' },
                    { name: 'Lenticchie lessate', qty: 100, unit: 'g', key: 'lenticchie' },
                    { name: 'Zucchine a rondelle grigliate', qty: 120, unit: 'g', key: 'zucchine' },
                    { name: 'Feta a cubetti', qty: 30, unit: 'g', key: 'feta' },
                    { name: 'Pomodorini', qty: 80, unit: 'g', key: 'pomodori' },
                    { name: 'Olio extravergine d\'oliva', qty: 5, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Lessa il farro in acqua salata (o usa farro precotto) e scolalo.',
                    'Griglia le zucchine 2 minuti per lato.',
                    'Unisci farro tiepido, lenticchie, zucchine, pomodorini e feta.',
                    'Condisci con olio, sale, pepe e menta fresca.'
                ],
                swapNote: 'Versione Classica: 20g di olio, olive taggiasche e 60g di feta (+220 kcal).'
            },
            {
                id: 'sf-12', title: 'Pizza Fit in Padella con Base di Albume e Avena', taste: 'salato', style: 'fit', meal: 'snack', time: 15, servings: 1,
                kcal: 380, macros: { p: 33, c: 34, f: 11 }, tags: ['high-protein', 'vegetariano', 'rapida'], emoji: '🍕',
                gradient: 'from-red-500 to-orange-600', keyIngredients: ['uova', 'avena', 'pomodori', 'mozzarella'],
                ingredients: [
                    { name: 'Albume d\'uovo', qty: 150, unit: 'g', key: 'uova' },
                    { name: 'Farina d\'avena', qty: 40, unit: 'g', key: 'avena' },
                    { name: 'Passata di pomodoro', qty: 60, unit: 'g', key: 'pomodori' },
                    { name: 'Mozzarella light', qty: 50, unit: 'g', key: 'mozzarella' },
                    { name: 'Origano, basilico, sale', qty: 2, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Mescola albume e farina d\'avena con un pizzico di sale.',
                    'Versa in padella antiaderente da 24 cm, copri e cuoci 4 minuti a fuoco basso.',
                    'Gira la base, stendi la passata, aggiungi la mozzarella e l\'origano.',
                    'Copri e cuoci altri 4 minuti finché la mozzarella fila.'
                ],
                swapNote: 'Versione Classica: base di pizza tradizionale e mozzarella fior di latte (+300 kcal).'
            },
            // ================= SALATI CLASSICI =================
            {
                id: 'sc-1', title: 'Spaghetti alla Carbonara Tradizionale', taste: 'salato', style: 'classica', meal: 'pranzo', time: 15, servings: 1,
                kcal: 690, macros: { p: 29, c: 70, f: 32 }, tags: ['rapida'], emoji: '🍝',
                gradient: 'from-yellow-500 to-amber-700', keyIngredients: ['pasta', 'guanciale', 'uova', 'parmigiano'],
                ingredients: [
                    { name: 'Spaghetti', qty: 90, unit: 'g', key: 'pasta' },
                    { name: 'Guanciale a listarelle', qty: 40, unit: 'g', key: 'guanciale' },
                    { name: 'Tuorli d\'uovo', qty: 40, unit: 'g', key: 'uova' },
                    { name: 'Pecorino romano grattugiato', qty: 25, unit: 'g', key: 'parmigiano' },
                    { name: 'Pepe nero macinato al momento', qty: 2, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Rosola il guanciale in padella senza olio finché è croccante, poi spegni.',
                    'Sbatti i tuorli con il pecorino e tanto pepe.',
                    'Scola la pasta al dente tenendo un mestolo d\'acqua e saltala nel grasso del guanciale.',
                    'A fuoco spento aggiungi la crema di uova e un po\' d\'acqua di cottura, mescolando fino a renderla cremosa.'
                ],
                swapNote: 'Versione Fit: pasta integrale 70g, 1 uovo intero + 60g albume, bresaola croccante al posto del guanciale e 10g di pecorino (-260 kcal).'
            },
            {
                id: 'sc-2', title: 'Lasagne alla Bolognese della Domenica', taste: 'salato', style: 'classica', meal: 'pranzo', time: 90, servings: 1,
                kcal: 720, macros: { p: 38, c: 58, f: 37 }, tags: ['high-protein'], emoji: '🫕',
                gradient: 'from-red-600 to-orange-700', keyIngredients: ['pasta', 'manzo', 'pomodori', 'latte', 'burro', 'parmigiano'],
                ingredients: [
                    { name: 'Sfoglia per lasagne', qty: 70, unit: 'g', key: 'pasta' },
                    { name: 'Macinato di manzo', qty: 100, unit: 'g', key: 'manzo' },
                    { name: 'Passata di pomodoro', qty: 120, unit: 'g', key: 'pomodori' },
                    { name: 'Latte intero (besciamella)', qty: 100, unit: 'ml', key: 'latte' },
                    { name: 'Burro e farina (besciamella)', qty: 15, unit: 'g', key: 'burro' },
                    { name: 'Parmigiano grattugiato', qty: 20, unit: 'g', key: 'parmigiano' },
                    { name: 'Carota, sedano, cipolla', qty: 40, unit: 'g', key: 'peperoni' }
                ],
                steps: [
                    'Prepara il ragù: soffritto di carota, sedano e cipolla, rosola il macinato, aggiungi la passata e cuoci 45 minuti.',
                    'Prepara la besciamella sciogliendo burro e farina e aggiungendo il latte caldo fino ad addensare.',
                    'Alterna in teglia sfoglia, ragù, besciamella e parmigiano per 3-4 strati.',
                    'Inforna a 190°C per 30 minuti e lascia riposare 10 minuti prima di tagliare.'
                ],
                swapNote: 'Versione Fit: macinato magro 5% di grassi, besciamella con latte scremato senza burro, metà parmigiano (-250 kcal).'
            },
            {
                id: 'sc-3', title: 'Risotto ai Funghi Porcini Mantecato', taste: 'salato', style: 'classica', meal: 'pranzo', time: 30, servings: 1,
                kcal: 560, macros: { p: 15, c: 72, f: 22 }, tags: ['vegetariano', 'senza-glutine'], emoji: '🍄',
                gradient: 'from-stone-500 to-amber-700', keyIngredients: ['riso', 'funghi', 'burro', 'parmigiano', 'peperoni'],
                ingredients: [
                    { name: 'Riso Carnaroli', qty: 85, unit: 'g', key: 'riso' },
                    { name: 'Funghi porcini (freschi o reidratati)', qty: 120, unit: 'g', key: 'funghi' },
                    { name: 'Burro', qty: 12, unit: 'g', key: 'burro' },
                    { name: 'Parmigiano grattugiato', qty: 20, unit: 'g', key: 'parmigiano' },
                    { name: 'Scalogno tritato', qty: 20, unit: 'g', key: 'peperoni' },
                    { name: 'Olio extravergine d\'oliva', qty: 5, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Trifola i funghi in padella con olio, aglio e prezzemolo per 5 minuti.',
                    'Soffriggi lo scalogno, tosta il riso e sfuma con un goccio di vino bianco.',
                    'Porta a cottura con brodo caldo, aggiungendo i funghi a metà cottura.',
                    'Fuori dal fuoco manteca con burro freddo e parmigiano, lascia riposare 1 minuto.'
                ],
                swapNote: 'Versione Fit: niente burro, manteca con 30g di ricotta light e 10g di parmigiano (-140 kcal).'
            },
            {
                id: 'sc-4', title: 'Pollo alla Cacciatora con Patate al Forno', taste: 'salato', style: 'classica', meal: 'secondo', time: 50, servings: 1,
                kcal: 610, macros: { p: 42, c: 45, f: 27 }, tags: ['senza-glutine', 'senza-lattosio', 'high-protein'], emoji: '🍗',
                gradient: 'from-red-700 to-amber-800', keyIngredients: ['pollo', 'pomodori', 'patate', 'olio evo', 'peperoni'],
                ingredients: [
                    { name: 'Sovracosce di pollo senza pelle', qty: 180, unit: 'g', key: 'pollo' },
                    { name: 'Pomodori pelati', qty: 150, unit: 'g', key: 'pomodori' },
                    { name: 'Patate a spicchi', qty: 200, unit: 'g', key: 'patate' },
                    { name: 'Olio extravergine d\'oliva', qty: 15, unit: 'g', key: 'olio evo' },
                    { name: 'Cipolla, olive, rosmarino', qty: 40, unit: 'g', key: 'peperoni' }
                ],
                steps: [
                    'Rosola il pollo con metà olio, aggiungi cipolla e rosmarino.',
                    'Sfuma con vino rosso, unisci pelati e olive e cuoci coperto 35 minuti.',
                    'Nel frattempo condisci le patate con l\'olio rimasto e cuocile in forno a 200°C per 35 minuti.'
                ],
                swapNote: 'Versione Fit: petto di pollo, 5g di olio totali e patate in friggitrice ad aria (-170 kcal).'
            },
            {
                id: 'sc-5', title: 'Parmigiana di Melanzane della Nonna', taste: 'salato', style: 'classica', meal: 'secondo', time: 70, servings: 1,
                kcal: 590, macros: { p: 24, c: 22, f: 45 }, tags: ['vegetariano', 'senza-glutine', 'low-carb'], emoji: '🍆',
                gradient: 'from-purple-700 to-red-700', keyIngredients: ['melanzane', 'pomodori', 'mozzarella', 'parmigiano', 'olio evo'],
                ingredients: [
                    { name: 'Melanzane a fette', qty: 300, unit: 'g', key: 'melanzane' },
                    { name: 'Passata di pomodoro', qty: 150, unit: 'g', key: 'pomodori' },
                    { name: 'Mozzarella fior di latte', qty: 70, unit: 'g', key: 'mozzarella' },
                    { name: 'Parmigiano grattugiato', qty: 25, unit: 'g', key: 'parmigiano' },
                    { name: 'Olio per friggere (assorbito)', qty: 25, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Friggi le fette di melanzana in olio caldo e asciugale su carta.',
                    'Cuoci la passata 15 minuti con basilico e sale.',
                    'Alterna in pirofila sugo, melanzane, mozzarella e parmigiano.',
                    'Inforna a 190°C per 30 minuti e servi tiepida.'
                ],
                swapNote: 'Versione Fit: melanzane grigliate invece che fritte e mozzarella light (-280 kcal).'
            },
            {
                id: 'sc-6', title: 'Pasta e Ceci alla Romana', taste: 'salato', style: 'classica', meal: 'pranzo', time: 30, servings: 1,
                kcal: 580, macros: { p: 22, c: 85, f: 16 }, tags: ['vegetariano', 'senza-lattosio'], emoji: '🫘',
                gradient: 'from-amber-600 to-yellow-700', keyIngredients: ['pasta', 'ceci', 'pomodori', 'olio evo'],
                ingredients: [
                    { name: 'Ditalini', qty: 70, unit: 'g', key: 'pasta' },
                    { name: 'Ceci lessati', qty: 150, unit: 'g', key: 'ceci' },
                    { name: 'Passata di pomodoro', qty: 60, unit: 'g', key: 'pomodori' },
                    { name: 'Olio extravergine d\'oliva', qty: 12, unit: 'g', key: 'olio evo' },
                    { name: 'Aglio, rosmarino, peperoncino', qty: 3, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Soffriggi aglio e rosmarino nell\'olio, aggiungi ceci e passata e cuoci 10 minuti.',
                    'Frulla metà dei ceci per rendere la base cremosa e allunga con acqua calda.',
                    'Cuoci la pasta direttamente nella crema, aggiungendo acqua se serve.',
                    'Servi con un filo d\'olio a crudo e pepe.'
                ],
                swapNote: 'Versione Fit: 5g di olio e 50g di pasta, più 100g di ceci (-110 kcal, più fibre e proteine).'
            },
            {
                id: 'sc-7', title: 'Cotoletta alla Milanese con Insalata', taste: 'salato', style: 'classica', meal: 'secondo', time: 20, servings: 1,
                kcal: 640, macros: { p: 38, c: 30, f: 40 }, tags: ['high-protein', 'senza-lattosio'], emoji: '🥩',
                gradient: 'from-amber-500 to-yellow-700', keyIngredients: ['manzo', 'uova', 'pane', 'burro', 'rucola'],
                ingredients: [
                    { name: 'Costoletta di vitello', qty: 160, unit: 'g', key: 'manzo' },
                    { name: 'Uovo sbattuto', qty: 50, unit: 'g', key: 'uova' },
                    { name: 'Pangrattato', qty: 35, unit: 'g', key: 'pane' },
                    { name: 'Burro chiarificato', qty: 25, unit: 'g', key: 'burro' },
                    { name: 'Insalata mista', qty: 80, unit: 'g', key: 'rucola' }
                ],
                steps: [
                    'Batti leggermente la carne, passala nell\'uovo e poi nel pangrattato premendo bene.',
                    'Friggi nel burro chiarificato 4 minuti per lato a fuoco medio.',
                    'Scola su carta, sala e servi con insalata e limone.'
                ],
                airfryerNote: 'Cotoletta spruzzata d\'olio a 200°C per 10-12 minuti: risparmi circa 120 kcal rispetto alla frittura.',
                swapNote: 'Versione Fit: fesa di tacchino, panatura con fiocchi d\'avena e cottura in friggitrice ad aria a 200°C per 10 minuti (-300 kcal).'
            },
            {
                id: 'sc-8', title: 'Spaghetti Aglio, Olio e Gamberi con Pomodorini', taste: 'salato', style: 'classica', meal: 'pranzo', time: 15, servings: 1,
                kcal: 560, macros: { p: 28, c: 70, f: 18 }, tags: ['senza-lattosio', 'rapida'], emoji: '🍤',
                gradient: 'from-rose-500 to-orange-600', keyIngredients: ['pasta', 'gamberi', 'olio evo', 'pomodori'],
                ingredients: [
                    { name: 'Spaghetti', qty: 90, unit: 'g', key: 'pasta' },
                    { name: 'Gamberi sgusciati', qty: 120, unit: 'g', key: 'gamberi' },
                    { name: 'Pomodorini', qty: 100, unit: 'g', key: 'pomodori' },
                    { name: 'Olio extravergine d\'oliva', qty: 15, unit: 'g', key: 'olio evo' },
                    { name: 'Aglio, prezzemolo, peperoncino', qty: 5, unit: 'g', key: 'dispensa' }
                ],
                steps: [
                    'Soffriggi aglio e peperoncino nell\'olio, aggiungi i pomodorini e cuoci 3 minuti.',
                    'Unisci i gamberi e sfuma con un goccio di vino bianco.',
                    'Scola la pasta al dente e saltala nel sugo con un mestolo d\'acqua di cottura e prezzemolo.'
                ],
                swapNote: 'Versione Fit: 70g di pasta, 5g di olio e 150g di gamberi (-140 kcal).'
            },
            {
                id: 'sc-9', title: 'Gnocchi di Patate al Pomodoro e Basilico', taste: 'salato', style: 'classica', meal: 'pranzo', time: 45, servings: 1,
                kcal: 540, macros: { p: 15, c: 95, f: 11 }, tags: ['vegetariano', 'senza-lattosio'], emoji: '🥔',
                gradient: 'from-red-500 to-rose-700', keyIngredients: ['patate', 'farina', 'uova', 'pomodori', 'olio evo'],
                ingredients: [
                    { name: 'Patate farinose lessate', qty: 250, unit: 'g', key: 'patate' },
                    { name: 'Farina 00', qty: 70, unit: 'g', key: 'farina' },
                    { name: 'Uovo', qty: 20, unit: 'g', key: 'uova' },
                    { name: 'Passata di pomodoro', qty: 120, unit: 'g', key: 'pomodori' },
                    { name: 'Olio extravergine d\'oliva', qty: 8, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Schiaccia le patate ancora calde, unisci farina e uovo e impasta velocemente.',
                    'Forma dei cilindri, taglia gli gnocchi e passali sui rebbi di una forchetta.',
                    'Cuoci il sugo 10 minuti con olio e basilico.',
                    'Lessa gli gnocchi finché salgono a galla e condiscili nel sugo.'
                ],
                swapNote: 'Versione Fit: metà porzione di gnocchi più 100g di ricotta light al forno (-120 kcal, +12g proteine).'
            },
            {
                id: 'sc-10', title: 'Club Sandwich con Pollo, Bacon e Uovo', taste: 'salato', style: 'classica', meal: 'snack', time: 15, servings: 1,
                kcal: 620, macros: { p: 36, c: 42, f: 33 }, tags: ['high-protein', 'rapida'], emoji: '🥪',
                gradient: 'from-amber-600 to-orange-700', keyIngredients: ['pane', 'pollo', 'guanciale', 'uova', 'pomodori'],
                ingredients: [
                    { name: 'Pan carré tostato (3 fette)', qty: 75, unit: 'g', key: 'pane' },
                    { name: 'Petto di pollo grigliato', qty: 90, unit: 'g', key: 'pollo' },
                    { name: 'Bacon croccante', qty: 25, unit: 'g', key: 'guanciale' },
                    { name: 'Uovo sodo a fette', qty: 50, unit: 'g', key: 'uova' },
                    { name: 'Pomodoro e lattuga', qty: 60, unit: 'g', key: 'pomodori' },
                    { name: 'Maionese', qty: 12, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Tosta il pan carré e spalma la maionese su un lato di ogni fetta.',
                    'Primo piano: pollo, lattuga e pomodoro. Secondo piano: bacon e uovo.',
                    'Chiudi con la terza fetta, fissa con stecchini e taglia in 4 triangoli.'
                ],
                swapNote: 'Versione Fit: pane integrale, yogurt greco con senape al posto della maionese e bresaola al posto del bacon (-220 kcal).'
            },
            {
                id: 'sc-11', title: 'Frittata di Patate e Cipolle al Forno', taste: 'salato', style: 'classica', meal: 'secondo', time: 35, servings: 1,
                kcal: 520, macros: { p: 24, c: 34, f: 31 }, tags: ['vegetariano', 'senza-glutine'], emoji: '🥘',
                gradient: 'from-yellow-400 to-amber-600', keyIngredients: ['uova', 'patate', 'parmigiano', 'peperoni', 'olio evo'],
                ingredients: [
                    { name: 'Uova intere', qty: 150, unit: 'g', key: 'uova' },
                    { name: 'Patate a fettine sottili', qty: 150, unit: 'g', key: 'patate' },
                    { name: 'Cipolla affettata', qty: 50, unit: 'g', key: 'peperoni' },
                    { name: 'Parmigiano grattugiato', qty: 15, unit: 'g', key: 'parmigiano' },
                    { name: 'Olio extravergine d\'oliva', qty: 12, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Cuoci patate e cipolla in padella con l\'olio e un goccio d\'acqua per 12 minuti.',
                    'Sbatti le uova con parmigiano, sale e pepe e unisci le patate.',
                    'Versa in una teglia rivestita e inforna a 180°C per 18 minuti.'
                ],
                swapNote: 'Versione Fit: 2 uova + 100g di albume, 5g di olio e cipolla in abbondanza (-150 kcal).'
            },
            {
                id: 'sc-12', title: 'Hamburger Gourmet con Cheddar e Patatine', taste: 'salato', style: 'classica', meal: 'pranzo', time: 25, servings: 1,
                kcal: 880, macros: { p: 42, c: 70, f: 46 }, tags: ['high-protein'], emoji: '🍔',
                gradient: 'from-orange-700 to-red-800', keyIngredients: ['manzo', 'pane', 'patate', 'formaggio spalmabile', 'pomodori'],
                ingredients: [
                    { name: 'Hamburger di manzo', qty: 150, unit: 'g', key: 'manzo' },
                    { name: 'Bun al sesamo', qty: 70, unit: 'g', key: 'pane' },
                    { name: 'Patate a bastoncino', qty: 150, unit: 'g', key: 'patate' },
                    { name: 'Formaggio cheddar a fette', qty: 25, unit: 'g', key: 'formaggio spalmabile' },
                    { name: 'Pomodoro, insalata, cipolla', qty: 60, unit: 'g', key: 'pomodori' },
                    { name: 'Olio per cottura patate', qty: 10, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Cuoci le patate in forno o friggitrice ad aria con l\'olio finché dorate (20 minuti).',
                    'Cuoci l\'hamburger su piastra rovente 3-4 minuti per lato, aggiungi il cheddar nell\'ultimo minuto.',
                    'Tosta il bun e componi con insalata, pomodoro e cipolla.'
                ],
                airfryerNote: 'Patatine a bastoncino con 5 g d\'olio, 200°C per 18-20 minuti, scuotendo due volte.',
                swapNote: 'Versione Fit: burger di manzo magro 5%, pane integrale, cheddar light e patate in friggitrice senza olio (-330 kcal).'
            },
            {
                id: 'sc-13', title: 'Vellutata di Zucca con Crostini e Parmigiano', taste: 'salato', style: 'classica', meal: 'pranzo', time: 30, servings: 1,
                kcal: 430, macros: { p: 14, c: 50, f: 19 }, tags: ['vegetariano'], emoji: '🎃',
                gradient: 'from-orange-500 to-amber-700', keyIngredients: ['zucca', 'patate', 'pane', 'parmigiano', 'olio evo'],
                ingredients: [
                    { name: 'Zucca a cubetti', qty: 300, unit: 'g', key: 'zucca' },
                    { name: 'Patata', qty: 80, unit: 'g', key: 'patate' },
                    { name: 'Crostini di pane', qty: 40, unit: 'g', key: 'pane' },
                    { name: 'Parmigiano grattugiato', qty: 15, unit: 'g', key: 'parmigiano' },
                    { name: 'Olio extravergine d\'oliva', qty: 10, unit: 'g', key: 'olio evo' }
                ],
                steps: [
                    'Cuoci zucca e patata in brodo vegetale per 20 minuti.',
                    'Frulla fino a una crema liscia e regola di sale e pepe.',
                    'Servi con crostini tostati, parmigiano e un filo d\'olio.'
                ],
                swapNote: 'Versione Fit: crostini integrali, 5g di olio e 100g di ceci tostati al posto del parmigiano (+9g proteine, -60 kcal).'
            }
        ];
