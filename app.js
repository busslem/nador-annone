/* Nador-Service : application unique (utilitaires, interface, sécurité, données Supabase, extensions).
   L'ordre des sections compte : ne pas les réarranger. À charger après la bibliothèque Supabase. */

/* ==================================================================
   1. UTILITAIRES MÉDIAS (photos, vidéos, villes)
   ================================================================== */
/* Utilitaires médias partagés (compression photos, lecture fichiers) */

function compresserImage(dataUrl) {
    return new Promise(res => {
        const img = new Image();
        img.onload = () => {
            const r = Math.min(1, 900 / Math.max(img.width, img.height));
            const c = document.createElement("canvas");
            c.width = Math.round(img.width * r);
            c.height = Math.round(img.height * r);
            const ctx = c.getContext("2d");
            ctx.fillStyle = "#fff";              // fond blanc (évite le noir des PNG transparents)
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            res(c.toDataURL("image/jpeg", 0.7));
        };
        img.onerror = () => res(dataUrl); 
        img.src = dataUrl;
    });
}

function lireFichier(file) {
    return new Promise(res => {
        const video = file.type.startsWith("video");
        if (!video && !file.type.startsWith("image")) return res(null);
        if (video && file.size > 2 * 1024 * 1024) { 
            alert(`« ${file.name} » dépasse 2 Mo : vidéo trop lourde.`); 
            return res(null); 
        }
        const r = new FileReader();
        r.onload = async e => res({ 
            type: video ? "video" : "image", 
            url: video ? e.target.result : await compresserImage(e.target.result) 
        });
        r.onerror = () => res(null);
        r.readAsDataURL(file);
    });
}

/* Zone glisser-déposer + clic. liste = tableau modifiable, maxPhotos = limite */
function brancherZone(zoneId, inputId, apercuId, liste, maxPhotos) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    const g = document.getElementById(apercuId);
    
    const dessiner = () => {
        g.innerHTML = "";
        liste.forEach((f, i) => {
            const el = document.createElement(f.type === "image" ? "img" : "video");
            el.src = f.url; 
            el.title = "Cliquer pour retirer";
            el.onclick = () => { liste.splice(i, 1); dessiner(); }; 
            g.appendChild(el);
        });
    };
    
    const ajouter = async files => {
        for (const file of Array.from(files)) {
            if (file.type.startsWith("image") && maxPhotos && liste.filter(x => x.type === "image").length >= maxPhotos) { 
                alert(maxPhotos + " photos maximum."); 
                continue; 
            }
            const m = await lireFichier(file); 
            if (m) { liste.push(m); dessiner(); }
        }
    };
    
    zone.onclick = () => input.click();
    zone.addEventListener("dragover", e => { e.preventDefault(); zone.style.background = "#e2e8f0"; });
    zone.addEventListener("dragleave", () => zone.style.background = "#f8fafc");
    zone.addEventListener("drop", e => { e.preventDefault(); zone.style.background = "#f8fafc"; ajouter(e.dataTransfer.files); });
    input.addEventListener("change", e => { ajouter(e.target.files); input.value = ""; });
    
    return dessiner;
}

const VILLES_MAROC = "Casablanca,Rabat,Fès,Marrakech,Tanger,Salé,Meknès,Agadir,Oujda,Kénitra,Tétouan,Témara,Safi,Mohammédia,Khouribga,El Jadida,Béni Mellal,Aït Melloul,Nador,Dar Bouazza,Taza,Settat,Berrechid,Khémisset,Inezgane,Ksar El Kébir,Larache,Guelmim,Khénifra,Berkane,Taourirt,Bouskoura,Fquih Ben Salah,Oued Zem,El Kelaa des Sraghna,Sidi Slimane,Errachidia,Guercif,Oulad Teima,Ben Guerir,Tifelt,Taroudant,Sefrou,Essaouira,Fnideq,Sidi Kacem,Tiznit,Tan-Tan,Ouarzazate,Souk El Arbaa,Youssoufia,Martil,Ain Harrouda,Skhirat,Ouazzane,Benslimane,Al Hoceima,Beni Ansar,M'diq,Sidi Bennour,Midelt,Azrou,Laâyoune,Dakhla,Smara,Boujdour,Tarfaya,Assilah,Chefchaouen,Ifrane,Zagora,Tinghir,Azilal,Kasba Tadla,Sidi Ifni,Bouarfa,Figuig,Jerada,Al Aroui,Selouane,Zeghanghane,Ras El Ma,Driouch,Midar,Imzouren,Ajdir,Bni Bouayach,Targuist,Rissani,Erfoud,Goulmima,Kelaat M'Gouna,Boumalne Dades,Sidi Yahya El Gharb,Mechra Bel Ksiri,Moulay Bousselham,Sidi Rahal,Bouznika,Mediouna,Nouaceur,El Hajeb,Moulay Yacoub,Boulemane,Missour,Outat El Haj,Tahla,Aknoul,Ahfir,Saïdia,Zaio,Oulad Ayad,Demnate,Chichaoua,Imintanoute,Tamanar,Sidi Bouzid,Oualidia,Azemmour,Had Soualem,Ouled Frej,Beni Mellal,Fkih Ben Salah,Assa,Tata,Akhfennir,Bir Gandouz,Guerguerat".split(",");

function remplirVilles(select, valeur) {
    const l = [...new Set(VILLES_MAROC)].sort((a, b) => a.localeCompare(b, "fr")); 
    l.push("Autre");
    select.innerHTML = '<option value="">— Choisir une ville —</option>' + l.map(v => `<option>${v}</option>`).join("");
    if (valeur) select.value = valeur;
}

/* ==================================================================
   2. INTERFACE (langues, annonces, flash, détail, dépôt, infos pratiques)
   ================================================================== */
/* ===== Nador-Service : script unifié ===== */

const $ = id => document.getElementById(id);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lire = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (e) { return def; } };
const trouver = id => annonces.find(a => String(a.id) === String(id));
const lireSession = (k, def) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? def; } catch (e) { return def; } };

let estAdmin = false;   // l'accès admin est accordé uniquement par Supabase (supabase-data.js)
let utilisateurConnecte = null;
let langueActuelle = "fr";
let fichiersUploades = [];
let modeInscription = false;
let etapeCode = null;   // inscription : {email} ou {phone} en attente du code de confirmation
let categorieActive = "toutes";
let termeRecherche = "";
const indexCarrousel = {};
let sousCategorieActive = null;
const SOUS_FORM = { cochees: new Set(), autreOn: false, autreTxt: "" };   // sous-catégories cochées au dépôt d'annonce
let annonceEnEdition = null;   // id de l'annonce en cours de modification (null = nouvelle annonce)

/* ===== RÉGLAGES FACILES À MODIFIER ===== */
const CANAL_CODE_TEL = "whatsapp";   // canal d'envoi du code pour les inscriptions par téléphone : "whatsapp" ou "sms"
const CODE_LONGUEUR = 6;   // longueur du code de confirmation (Supabase envoie 6 chiffres ; 4 chiffres exigerait une fonction serveur)
const VITESSE_FLASH = 55;   // vitesse de la bande Flash en pixels par seconde (plus petit = plus lent)
const CONTACT = {           // coordonnées affichées dans « Nous contacter » (laissez "" pour masquer un moyen)
    whatsapp: "0646938002",
    telephone: "+212646938002",
    email: "nadorannoncepub@gmail.com"
};
const VILLE_INFO = { lat: 35.1681, lon: -2.9335 };   // Nador : position pour la météo et les horaires de prière

/* ---------- Données (chargées depuis Supabase en fin de fichier) ---------- */
let annonces = [], flashs = [];
let nbVisites = 0;
let favoris = [];   // favoris du compte connecté : enregistrés dans le localStorage de cet appareil, sous la clé « favoris:<id du compte> »
try { localStorage.removeItem("favoris"); } catch (e) {}   // ancienne liste commune à tous les visiteurs : supprimée
const cleFavoris = () => utilisateurConnecte ? "favoris:" + utilisateurConnecte.id : null;
function chargerFavoris() {
    const k = cleFavoris(), l = k ? lire(k, []) : [];
    favoris = Array.isArray(l) ? l.map(String) : [];
}
function exigerCompteFavoris() {   // vrai si connecté ; sinon invite à se connecter
    if (utilisateurConnecte) return true;
    document.querySelectorAll("dialog[open]").forEach(d => { if (d.id !== "modal-user") d.close(); });
    alert(t("fav_connexion"));
    ouvrirModalUser();
    return false;
}
let modeFavoris = false;             // vrai = la liste n'affiche que les favoris
const estFavori = id => favoris.includes(String(id));

/* ---------- Langues ---------- */
const traductions = {
    fr: { flash_title: "⚡ NadorPro Flash :", deposer_titre: "📝 Déposer une annonce", lbl_titre: "Titre de l'annonce *", lbl_ville: "Ville *", lbl_cat: "Catégorie *", lbl_tel: "Téléphone *", lbl_loc: "Localisation (Google Maps, Waze…) — facultatif", lbl_prix: "Prix (Optionnel)", lbl_desc: "Description détaillée *", btn_suivant: "Suivant →", lbl_medias: "Glissez ou sélectionnez vos fichiers (Photos, Vidéos)", btn_retour: "⬅️ Retour", btn_publier: "Publier l'annonce", annonces_titre: "Annonces récentes", visiteurs: "Visiteurs", vues: "vues" },
    en: { flash_title: "⚡ NadorPro Flash :", deposer_titre: "📝 Post an Ad", lbl_titre: "Ad Title *", lbl_ville: "City *", lbl_cat: "Category *", lbl_tel: "Phone *", lbl_loc: "Location (Google Maps, Waze…) — optional", lbl_prix: "Price (Optional)", lbl_desc: "Detailed Description *", btn_suivant: "Next →", lbl_medias: "Drag & drop your files (Photos, Videos)", btn_retour: "⬅️ Back", btn_publier: "Publish Ad", annonces_titre: "Recent Ads", visiteurs: "Visitors", vues: "views" },
    ar: { flash_title: "⚡ NadorPro Flash :", deposer_titre: "📝 أضف إعلانًا", lbl_titre: "عنوان الإعلان *", lbl_ville: "المدينة *", lbl_cat: "الفئة *", lbl_tel: "الهاتف *", lbl_loc: "الموقع (Google Maps، Waze…) — اختياري", lbl_prix: "السعر (اختياري)", lbl_desc: "وصف مفصل *", btn_suivant: "التالي →", lbl_medias: "اسحب ملفاتك أو اخترها (صور، فيديوهات)", btn_retour: "⬅️ رجوع", btn_publier: "نشر الإعلان", annonces_titre: "أحدث الإعلانات", visiteurs: "الزوار", vues: "مشاهدة" }
};

traductions.es = { flash_title: "⚡ NadorPro Flash :", deposer_titre: "📝 Publicar un anuncio", lbl_titre: "Título del anuncio *", lbl_ville: "Ciudad *", lbl_cat: "Categoría *", lbl_tel: "Teléfono *", lbl_loc: "Ubicación (Google Maps, Waze…) — opcional", lbl_prix: "Precio (opcional)", lbl_desc: "Descripción detallada *", btn_suivant: "Siguiente →", lbl_medias: "Arrastra o selecciona tus archivos (fotos, vídeos)", btn_retour: "⬅️ Volver", btn_publier: "Publicar anuncio", annonces_titre: "Anuncios recientes", visiteurs: "Visitantes", vues: "vistas" };

/* Textes supplémentaires de l'interface (cartes, détails, boutons du haut, messages) */
Object.assign(traductions.fr, {
    tagline: "Votre portail dynamique pour trouver des artisans et prestataires qualifiés, des solutions de transport et de logistique, ainsi que des produits et matériels, en toute simplicité.",
    btn_login: "👤 Se Connecter", btn_publier_top: "➕ Publier", btn_admin: "🔧 Admin", btn_logout: "Déconnexion",
    btn_rechercher: "Rechercher", placeholder_recherche: "Rechercher une annonce (titre, description, ville, catégorie)...",
    bonjour: "Bonjour", voir_plus: "Voir plus", prix_non_specifie: "Prix non spécifié", devise: "DH", pas_image: "Pas d'image",
    prem_titre: "⭐ Annonces Premium", autres_annonces: "Autres annonces",
    aucune_annonce: "Aucune annonce pour le moment.", aucune_categorie: "Aucune annonce dans cette catégorie.", aucun_resultat: "Aucun résultat pour « {q} ».",
    lbl_categorie: "Catégorie", ville_det: "Ville", lbl_vues: "Vues", lbl_contact: "Contact", lbl_galerie: "Galerie",
    galerie_astuce: "(cliquez sur une photo pour l'agrandir)", cliquer_agrandir: "Cliquer pour agrandir", lbl_localisation: "Localisation",
    btn_appeler: "Appeler", retour_accueil: "Retour à l'accueil", modifier: "Modifier", supprimer: "Supprimer",
    loc_waze: "Ouvrir dans Waze", loc_gmaps: "Ouvrir dans Google Maps", loc_autre: "Ouvrir la localisation", maroc: "Maroc",
    trad_auto: "🌐 Le contenu des annonces est traduit automatiquement (des erreurs sont possibles).",
    trad_indisponible: "⚠️ Traduction automatique indisponible pour le moment : le texte original est affiché.",
    note_trad: "🌐 Traduit automatiquement"
});
Object.assign(traductions.en, {
    tagline: "Your dynamic portal to find skilled craftsmen and service providers, transport and logistics solutions, and products and equipment, with ease.",
    btn_login: "👤 Log in", btn_publier_top: "➕ Post", btn_admin: "🔧 Admin", btn_logout: "Log out",
    btn_rechercher: "Search", placeholder_recherche: "Search an ad (title, description, city, category)...",
    bonjour: "Hello", voir_plus: "See more", prix_non_specifie: "Price not specified", devise: "DH", pas_image: "No image",
    prem_titre: "⭐ Premium Ads", autres_annonces: "Other ads",
    aucune_annonce: "No ads yet.", aucune_categorie: "No ads in this category.", aucun_resultat: "No results for “{q}”.",
    lbl_categorie: "Category", ville_det: "City", lbl_vues: "Views", lbl_contact: "Contact", lbl_galerie: "Gallery",
    galerie_astuce: "(click a photo to enlarge it)", cliquer_agrandir: "Click to enlarge", lbl_localisation: "Location",
    btn_appeler: "Call", retour_accueil: "Back to home", modifier: "Edit", supprimer: "Delete",
    loc_waze: "Open in Waze", loc_gmaps: "Open in Google Maps", loc_autre: "Open location", maroc: "Morocco",
    trad_auto: "🌐 Ad content is automatically translated (mistakes are possible).",
    trad_indisponible: "⚠️ Automatic translation is unavailable right now: the original text is shown.",
    note_trad: "🌐 Automatically translated"
});
Object.assign(traductions.ar, {
    tagline: "بوابتك الديناميكية للعثور على حرفيين ومقدمي خدمات مؤهلين، وحلول النقل واللوجستيك، والمنتجات والمعدات بكل سهولة.",
    btn_login: "👤 تسجيل الدخول", btn_publier_top: "➕ انشر", btn_admin: "🔧 المسؤول", btn_logout: "تسجيل الخروج",
    btn_rechercher: "بحث", placeholder_recherche: "ابحث عن إعلان (العنوان، الوصف، المدينة، الفئة)...",
    bonjour: "مرحبا", voir_plus: "عرض المزيد", prix_non_specifie: "السعر غير محدد", devise: "درهم", pas_image: "لا توجد صورة",
    prem_titre: "⭐ إعلانات مميزة (Premium)", autres_annonces: "إعلانات أخرى",
    aucune_annonce: "لا توجد إعلانات حاليا.", aucune_categorie: "لا توجد إعلانات في هذه الفئة.", aucun_resultat: "لا توجد نتائج عن «{q}».",
    lbl_categorie: "الفئة", ville_det: "المدينة", lbl_vues: "المشاهدات", lbl_contact: "الاتصال", lbl_galerie: "المعرض",
    galerie_astuce: "(اضغط على الصورة لتكبيرها)", cliquer_agrandir: "اضغط للتكبير", lbl_localisation: "الموقع",
    btn_appeler: "اتصال", retour_accueil: "العودة إلى الرئيسية", modifier: "تعديل", supprimer: "حذف",
    loc_waze: "افتح في 🚗 Waze", loc_gmaps: "افتح في خرائط Google", loc_autre: "افتح الرابط", maroc: "المغرب",
    trad_auto: "🌐 يتم ترجمة محتوى الإعلانات تلقائيا (قد توجد أخطاء).",
    trad_indisponible: "⚠️ الترجمة التلقائية غير متاحة حاليا: يتم عرض النص الأصلي.",
    note_trad: "🌐 مترجم تلقائيا"
});

Object.assign(traductions.es, {
    tagline: "Tu portal dinámico para encontrar artesanos y profesionales cualificados, soluciones de transporte y logística, y productos y equipos con total facilidad.",
    btn_login: "👤 Iniciar sesión", btn_publier_top: "➕ Publicar", btn_admin: "🔧 Admin", btn_logout: "Cerrar sesión",
    btn_rechercher: "Buscar", placeholder_recherche: "Buscar un anuncio (título, descripción, ciudad, categoría)...",
    bonjour: "Hola", voir_plus: "Ver más", prix_non_specifie: "Precio no especificado", devise: "DH", pas_image: "Sin imagen",
    prem_titre: "⭐ Anuncios Premium", autres_annonces: "Otros anuncios",
    aucune_annonce: "Todavía no hay anuncios.", aucune_categorie: "No hay anuncios en esta categoría.", aucun_resultat: "Ningún resultado para «{q}».",
    lbl_categorie: "Categoría", ville_det: "Ciudad", lbl_vues: "Vistas", lbl_contact: "Contacto", lbl_galerie: "Galería",
    galerie_astuce: "(haz clic en una foto para ampliarla)", cliquer_agrandir: "Clic para ampliar", lbl_localisation: "Ubicación",
    btn_appeler: "Llamar", retour_accueil: "Volver al inicio", modifier: "Editar", supprimer: "Eliminar",
    loc_waze: "Abrir en Waze", loc_gmaps: "Abrir en Google Maps", loc_autre: "Abrir la ubicación", maroc: "Marruecos",
    trad_auto: "🌐 El contenido de los anuncios se traduce automáticamente (pueden producirse errores).",
    trad_indisponible: "⚠️ La traducción automática no está disponible por ahora: se muestra el texto original.",
    note_trad: "🌐 Traducido automáticamente"
});

/* ===== Textes des nouvelles fonctions (contact, sous-catégories, infos pratiques, localisation, page de détail) ===== */
const ES_AJ = {
    btn_contact: "✉️ Contáctanos", contact_titre: "✉️ Contáctanos", contact_intro: "Escríbenos: elige el medio que más te convenga.",
    contact_nom: "Tu nombre", contact_msg: "Tu mensaje", contact_wa: "💬 Enviar por WhatsApp", contact_mail: "📧 Enviar por correo electrónico",
    contact_tel: "📞 Llamar", contact_vide: "Los datos de contacto estarán disponibles próximamente.", contact_sujet: "Mensaje desde NadorPro",
    btn_apropos: "🏙️ Quiénes somos", btn_legal: "⚖️ Política de privacidad", btn_infos: "ℹ️ Información útil",
    lbl_souscat: "Subcategoría (opcional)", sous_aucune: "— Ninguna —", sous_tout: "Toda la categoría", sous_aria: "Subcategorías",
    filtre: "Filtro", retirer_filtre: "Quitar el filtro",
    info_medias: "Máximo 7 fotos (cámara o galería) · vídeos de 2 MB como máximo · opcional",
    det_annonce: "📄 Anuncio", det_flash: "⚡ Noticia flash",
    loc_gps: "📍 Mi ubicación actual", loc_choisir: "🗺️ Elegir en Google Maps", loc_gps_attente: "Buscando tu ubicación…", loc_gps_ok: "✅ Ubicación añadida.",
    loc_gps_err: "No se pudo obtener la ubicación: permite el acceso a la ubicación en tu navegador.",
    loc_gps_non: "La ubicación no está disponible en este dispositivo.", loc_lien_extrait: "✅ Enlace detectado en el texto compartido.",
    info_titre: "ℹ️ Información útil — Nador", info_priere: "Horarios de oración", info_meteo: "Tiempo", info_trains: "Trenes",
    info_pharmacies: "Farmacias de guardia", info_numeros: "Números útiles", info_chargement: "Cargando…",
    info_erreur: "Información no disponible por el momento.", info_hors_ligne: "Sin conexión: se muestran los últimos datos guardados.",
    info_prochaine: "próxima", info_source_priere: "Actualización automática cada día (fuente: Aladhan, método de Marruecos).",
    info_source_meteo: "Actualizado automáticamente cada 30 minutos (fuente: Open-Meteo).",
    info_humidite: "Humedad", info_vent: "Viento", info_maj: "Actualizado el",
    info_aucune: "Todavía no hay información guardada. Consulta los sitios oficiales a continuación.",
    info_actualiser: "🔄 Actualizar", info_modifier: "🔄 Actualizar", info_sites: "Sitios oficiales marroquíes",
    num_police: "Policía", num_gendarmerie: "Gendarmería Real", num_pompiers: "Protección civil (bomberos)", num_samu: "Ambulancia / SAMU",
    p_Fajr: "Fayr", p_Sunrise: "Amanecer", p_Dhuhr: "Dhuhr", p_Asr: "Asr", p_Maghrib: "Magrib", p_Isha: "Isha",
    btn_publier_top: "➕ Publicar", deposer_titre: "📝 Publicar un anuncio", btn_publier: "Publicar", btn_demander: "🙋 Solicitar un servicio",
    btn_installer: "📲 Instalar la aplicación", lien_confid: "Política de privacidad", lbl_region: "Región", lbl_quartier: "Barrio",
    lbl_secteur: "Sector / ámbito",
    placeholder_recherche: "Palabra clave (título, descripción, ciudad, barrio…) — francés, inglés, árabe, darija"
};
function ajoutTrad(cle, fr, en, ar, es) { traductions.fr[cle] = fr; traductions.en[cle] = en; traductions.ar[cle] = ar; traductions.es[cle] = es !== undefined ? es : (ES_AJ[cle] !== undefined ? ES_AJ[cle] : en); }
ajoutTrad("btn_signup", "📝 S'inscrire", "📝 Sign up", "📝 إنشاء حساب", "📝 Registrarse");
ajoutTrad("btn_contact", "✉️ Nous contacter", "✉️ Contact us", "✉️ اتصل بنا");
ajoutTrad("contact_titre", "✉️ Nous contacter", "✉️ Contact us", "✉️ اتصل بنا");
ajoutTrad("contact_intro", "Écrivez-nous : choisissez le moyen qui vous convient.", "Write to us: pick the way that suits you.", "راسلنا: اختر الوسيلة التي تناسبك.");
ajoutTrad("contact_nom", "Votre nom", "Your name", "اسمك");
ajoutTrad("contact_msg", "Votre message", "Your message", "رسالتك");
ajoutTrad("contact_wa", "💬 Envoyer par WhatsApp", "💬 Send via WhatsApp", "💬 إرسال عبر واتساب");
ajoutTrad("contact_mail", "📧 Envoyer par e-mail", "📧 Send by e-mail", "📧 إرسال عبر البريد الإلكتروني");
ajoutTrad("contact_tel", "📞 Appeler", "📞 Call", "📞 اتصال");
ajoutTrad("contact_vide", "Les coordonnées de contact seront bientôt disponibles.", "Contact details will be available soon.", "ستتوفر بيانات الاتصال قريبا.");
ajoutTrad("contact_sujet", "Message depuis NadorPro", "Message from NadorPro", "رسالة من NadorPro");
ajoutTrad("btn_apropos", "🏙️ Qui sommes-nous", "🏙️ About us", "🏙️ من نحن");
ajoutTrad("btn_legal", "⚖️ Politique de confidentialité", "⚖️ Privacy policy", "⚖️ سياسة الخصوصية");
ajoutTrad("btn_infos", "ℹ️ Infos pratiques", "ℹ️ Useful info", "ℹ️ معلومات مفيدة");
ajoutTrad("lbl_souscat", "Sous-catégorie (facultatif)", "Subcategory (optional)", "الفئة الفرعية (اختياري)");
ajoutTrad("sous_aucune", "— Aucune —", "— None —", "— لا شيء —");
ajoutTrad("fav_connexion", "Les favoris sont réservés aux membres : connectez-vous ou créez un compte pour les utiliser.", "Favourites are for members: sign in or create an account to use them.", "المفضلة متاحة للأعضاء فقط: سجّل الدخول أو أنشئ حساباً لاستخدامها.", "Los favoritos son solo para miembros: inicia sesión o crea una cuenta para usarlos.");
ajoutTrad("lbl_souscat", "Sous-catégories (facultatif, plusieurs choix possibles)", "Subcategories (optional, you can tick several)", "الفئات الفرعية (اختياري، يمكن اختيار أكثر من واحدة)", "Subcategorías (opcional, puedes marcar varias)");
ajoutTrad("sous_autres", "Autres", "Other", "أخرى", "Otras");
ajoutTrad("sous_autres_ph", "Précisez votre activité…", "Specify your activity…", "حدد نشاطك…", "Especifica tu actividad…");
ajoutTrad("sous_tout", "Toute la catégorie", "Whole category", "كل الفئة");
ajoutTrad("sous_aria", "Sous-catégories", "Subcategories", "الفئات الفرعية");
ajoutTrad("filtre", "Filtre", "Filter", "تصفية");
ajoutTrad("retirer_filtre", "Retirer le filtre", "Remove filter", "إزالة التصفية");
ajoutTrad("info_medias", "Autant de photos que vous voulez · vidéos 2 Mo max · facultatif", "As many photos as you like · videos 2 MB max · optional", "عدد غير محدود من الصور · فيديوهات 2 ميغابايت كحد أقصى · اختياري");
ajoutTrad("det_annonce", "📄 Annonce", "📄 Ad", "📄 إعلان");
ajoutTrad("det_flash", "⚡ Flash info", "⚡ Flash news", "⚡ خبر عاجل");
ajoutTrad("loc_gps", "📍 Ma position actuelle", "📍 My current location", "📍 موقعي الحالي");
ajoutTrad("loc_choisir", "🗺️ Choisir sur Google Maps", "🗺️ Pick on Google Maps", "🗺️ اختيار على خرائط Google");
ajoutTrad("loc_gps_attente", "Recherche de votre position…", "Finding your position…", "جارٍ البحث عن موقعك…");
ajoutTrad("loc_gps_ok", "✅ Position ajoutée.", "✅ Position added.", "✅ تمت إضافة الموقع.");
ajoutTrad("loc_gps_err", "Position impossible : autorisez la localisation dans votre navigateur.", "Could not get your position: please allow location access.", "تعذر تحديد الموقع: اسمح بالوصول إلى الموقع في المتصفح.");
ajoutTrad("loc_gps_non", "La localisation n'est pas disponible sur cet appareil.", "Location is not available on this device.", "خدمة الموقع غير متوفرة على هذا الجهاز.");
ajoutTrad("loc_lien_extrait", "✅ Lien détecté dans le texte partagé.", "✅ Link detected in the shared text.", "✅ تم اكتشاف رابط في النص المشارك.");
ajoutTrad("info_titre", "ℹ️ Infos pratiques — Nador", "ℹ️ Useful info — Nador", "ℹ️ معلومات مفيدة — الناظور");
ajoutTrad("info_priere", "Horaires de prière", "Prayer times", "أوقات الصلاة");
ajoutTrad("info_meteo", "Météo", "Weather", "الطقس");
ajoutTrad("info_trains", "Trains", "Trains", "القطارات");
ajoutTrad("info_pharmacies", "Pharmacies de garde", "On-duty pharmacies", "الصيدليات المناوبة");
ajoutTrad("info_numeros", "Numéros utiles", "Useful numbers", "أرقام مفيدة");
ajoutTrad("info_chargement", "Chargement…", "Loading…", "جارٍ التحميل…");
ajoutTrad("info_erreur", "Informations indisponibles pour le moment.", "Information unavailable right now.", "المعلومات غير متاحة حاليا.");
ajoutTrad("info_hors_ligne", "Connexion indisponible : dernières données enregistrées.", "No connection: last saved data shown.", "لا يوجد اتصال: عرض آخر البيانات المحفوظة.");
ajoutTrad("info_prochaine", "prochaine", "next", "التالية");
ajoutTrad("info_source_priere", "Mise à jour automatique chaque jour (source : Aladhan, méthode Maroc).", "Updated automatically every day (source: Aladhan, Morocco method).", "تحديث تلقائي كل يوم (المصدر: Aladhan، طريقة المغرب).");
ajoutTrad("info_source_meteo", "Actualisée automatiquement toutes les 30 minutes (source : Open-Meteo).", "Updated automatically every 30 minutes (source: Open-Meteo).", "تحديث تلقائي كل 30 دقيقة (المصدر: Open-Meteo).");
ajoutTrad("info_humidite", "Humidité", "Humidity", "الرطوبة");
ajoutTrad("info_vent", "Vent", "Wind", "الرياح");
ajoutTrad("info_maj", "Mis à jour le", "Updated on", "آخر تحديث");
ajoutTrad("info_aucune", "Aucune information enregistrée pour le moment. Consultez les sites officiels ci-dessous.", "Nothing saved yet. See the official sites below.", "لا توجد معلومات محفوظة حاليا. راجع المواقع الرسمية أدناه.");
ajoutTrad("info_actualiser", "🔄 Actualiser", "🔄 Refresh", "🔄 تحديث");
ajoutTrad("info_modifier", "🔄 Mettre à jour", "🔄 Update", "🔄 تحديث");
ajoutTrad("info_sites", "Sites officiels marocains", "Official Moroccan websites", "مواقع مغربية رسمية");
ajoutTrad("num_police", "Police", "Police", "الشرطة");
ajoutTrad("num_gendarmerie", "Gendarmerie Royale", "Royal Gendarmerie", "الدرك الملكي");
ajoutTrad("num_pompiers", "Protection civile (pompiers)", "Civil protection (fire brigade)", "الوقاية المدنية (الإطفاء)");
ajoutTrad("num_samu", "Ambulance / SAMU", "Ambulance / SAMU", "الإسعاف / سامو");
["Fajr:الفجر:Fajr:Fajr", "Sunrise:الشروق:Sunrise:Lever du soleil", "Dhuhr:الظهر:Dhuhr:Dhuhr", "Asr:العصر:Asr:Asr", "Maghrib:المغرب:Maghrib:Maghrib", "Isha:العشاء:Isha:Isha"].forEach(x => {
    const [k, ar, en, fr] = x.split(":");
    ajoutTrad("p_" + k, fr, en, ar);
});

/* Nouveaux textes : bouton de retour, fermeture, cases « prestations » du formulaire Publier */
ajoutTrad("retour_principal", "Retour à l'accueil", "Back to home", "العودة إلى الرئيسية", "Volver al inicio");
ajoutTrad("fermer_cat", "Fermer", "Close", "إغلاق", "Cerrar");
ajoutTrad("opts_titre", "Mes tâches principales (visibles par les clients)", "My main tasks (shown to customers)", "مهامي الرئيسية (ظاهرة للزبناء)", "Mis tareas principales (visibles para los clientes)");
ajoutTrad("opts_aide", "Tâches principales proposées pour cette sous-catégorie, cochées automatiquement. Décochez ce qui ne vous concerne pas : seules les cases cochées seront affichées aux clients.", "Main tasks suggested for this subcategory, ticked automatically. Untick anything that does not apply: only ticked items are shown to customers.", "المهام الرئيسية المقترحة لهذه الفئة الفرعية، محددة تلقائيا. ألغِ تحديد ما لا ينطبق عليك: لن تظهر للزبناء إلا الخانات المحددة.", "Tareas principales sugeridas para esta subcategoría, marcadas automáticamente. Desmarca lo que no te corresponda: los clientes solo verán las casillas marcadas.");
ajoutTrad("opts_det", "Prestations proposées", "Services offered", "الخدمات المقدمة", "Servicios ofrecidos");

const t = k => (traductions[langueActuelle] && traductions[langueActuelle][k]) ?? traductions.fr[k] ?? k;

function changerLangue(lang) {
    if (!traductions[lang]) lang = "fr";
    langueActuelle = lang;
    echecTrad = false;
    try { localStorage.setItem("langue", JSON.stringify(lang)); } catch (e) {}
    document.documentElement.lang = lang;
    document.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(el => {
        const v = traductions[lang][el.dataset.i18n];
        if (v) el.textContent = v;
    });
    const champ = $("champ-recherche");
    if (champ) champ.placeholder = t("placeholder_recherche");
    majTitresCategories();
    afficherStats();
    majUI();   // réaffiche flashs + annonces (avec traduction du contenu)
    majSousCatDepot();
    rendreDetail();
}

function afficherStats() { 
    const tv = $("txt-visites"); tv.textContent = "";
    const lib = document.createElement("span"); lib.className = "vis-lib"; lib.textContent = `${t("visiteurs")} : `;
    tv.append(lib, String(nbVisites));
    $("txt-visites").dataset.n = nbVisites;
}

/* ---------- Traduction automatique du contenu des annonces ----------
   Les données d'origine ne sont JAMAIS modifiées : on traduit seulement l'affichage.
   Service utilisé : MyMemory (gratuit, sans clé). Pour changer de service (DeepL, Google Cloud…),
   il suffit de modifier la fonction traduireMorceau() ci-dessous. */
const cacheTrad = new Map();
try { Object.entries(lireSession("cacheTrad", {})).forEach(([k, v]) => cacheTrad.set(k, v)); } catch (e) {}
const enCoursTrad = new Map();
let pauseTradJusqua = 0;   // après un échec, on attend 1 minute avant de réessayer
let echecTrad = false;

const hashTexte = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + "-" + s.length; };

/* Langue du texte : arabe si plus de lettres arabes que latines, sinon français (langue du site) */
function langueDuTexte(txt) {
    const ar = (String(txt).match(/[\u0600-\u06FF]/g) || []).length;
    const lat = (String(txt).match(/[A-Za-zÀ-ÿ]/g) || []).length;
    return ar > lat ? "ar" : "fr";
}

function sauverCacheTrad() {
    try { sessionStorage.setItem("cacheTrad", JSON.stringify(Object.fromEntries(Array.from(cacheTrad.entries()).slice(-300)))); } catch (e) {}
}

/* Découpe un long texte en morceaux (le service accepte ~500 octets par requête), sans perdre un seul caractère */
function decouper(texte, max = 450) {
    const octets = s => new TextEncoder().encode(s).length;
    const morceaux = [];
    let cur = "";
    const ajouter = s => {
        if (octets(cur + s) <= max) { cur += s; return; }
        if (cur) { morceaux.push(cur); cur = ""; }
        cur = s;
    };
    const phrases = texte.match(/[^.!?\u061F…\n]*[.!?\u061F…]+\s*|[^.!?\u061F…\n]+\s*|\s+/g) || [];
    for (const ph of phrases) {
        if (octets(ph) <= max) { ajouter(ph); continue; }
        for (const mot of ph.match(/\S+\s*|\s+/g) || []) {
            if (octets(mot) <= max) { ajouter(mot); continue; }
            for (let i = 0; i < mot.length; i += 100) ajouter(mot.slice(i, i + 100));
        }
    }
    if (cur) morceaux.push(cur);
    return morceaux;
}

const decoderHTML = s => { const d = document.createElement("textarea"); d.innerHTML = s; return d.value; };

/* Au plus 3 requêtes en même temps */
let tradActifs = 0;
const tradAttente = [];
function limiter(fn) {
    return new Promise(resolve => {
        const lancer = () => {
            tradActifs++;
            fn().then(resolve, () => resolve(null)).finally(() => {
                tradActifs--;
                if (tradAttente.length) tradAttente.shift()();
            });
        };
        if (tradActifs < 3) lancer(); else tradAttente.push(lancer);
    });
}

/* Traduit UN morceau. Retourne le texte traduit, ou null en cas d'échec (réseau, quota dépassé…) */
async function traduireMorceau(txt, src, cible) {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), 10000);
    try {
        /* Glossaire : « مجزرة » = boucherie (et non « massacre ») */
        const aCorriger = src === "ar" && /مجزر[ةه]/.test(txt);
        if (aCorriger) txt = txt.replace(/(ال)?مجزر[ةه]/g, "$1جزارة");
        const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(txt) + "&langpair=" + src + "|" + cible;
        const rep = await fetch(url, { signal: ctrl.signal });
        if (!rep.ok) return null;
        const j = await rep.json();
        const res = j && j.responseData && j.responseData.translatedText;
        if (Number(j.responseStatus) !== 200 || !res || /MYMEMORY WARNING|INVALID|QUERY LENGTH LIMIT/i.test(res)) return null;
        let sortie = decoderHTML(res);
        if (aCorriger) sortie = sortie.replace(/\b(massacres?|carnage|slaughterhouses?|abattoirs?)\b/gi, m => { const r = cible === "fr" ? "boucherie" : "butcher shop"; return m[0] === m[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r; });
        return sortie;
    } catch (e) {
        return null;
    } finally {
        clearTimeout(minuteur);
    }
}

/* Traduction déjà connue (immédiate) ou null */
function traductionCachee(texte, cible) {
    if (!String(texte || "").trim() || langueDuTexte(texte) === cible) return null;
    const v = cacheTrad.get("v2|" + cible + "|" + hashTexte(texte));
    return v === undefined ? null : v;
}

/* Traduit un texte vers la langue « cible » ; résout null si inutile ou impossible */
function traduireTexte(texte, cible) {
    texte = String(texte ?? "");
    if (!texte.trim()) return Promise.resolve(null);
    const src = langueDuTexte(texte);
    if (src === cible) return Promise.resolve(null);
    const cle = "v2|" + cible + "|" + hashTexte(texte);
    if (cacheTrad.has(cle)) return Promise.resolve(cacheTrad.get(cle));
    if (enCoursTrad.has(cle)) return enCoursTrad.get(cle);
    if (Date.now() < pauseTradJusqua) { echecTrad = true; return Promise.resolve(null); }

    const p = (async () => {
        const sortie = [];
        for (const m of decouper(texte)) {
            const coeur = m.trim();
            if (!coeur) { sortie.push(m); continue; }
            const tr = await limiter(() => traduireMorceau(coeur, src, cible));
            if (tr === null) { pauseTradJusqua = Date.now() + 60000; echecTrad = true; return null; }
            sortie.push(m.match(/^\s*/)[0] + tr + m.match(/\s*$/)[0]);
        }
        const resultat = sortie.join("");
        cacheTrad.set(cle, resultat);
        sauverCacheTrad();
        echecTrad = false;
        return resultat;
    })();
    enCoursTrad.set(cle, p);
    p.finally(() => enCoursTrad.delete(cle));
    return p;
}

/* Texte d'origine (français ou arabe, tel que saisi) d'un élément marqué data-trad */
const extraitTraduisible = a => {
    const d = String(a.description || "");
    return d.length > 100 ? d.substring(0, 100).replace(/\s+\S*$/, "") : d;
};

function texteOriginal(el) {
    const d = el.dataset;
    if (d.aid) {
        const a = trouver(d.aid);
        if (!a) return "";
        if (d.trad === "titre") return a.titre;
        if (d.trad === "desc") return a.description;
        if (d.trad === "extrait") return extraitTraduisible(a);
    } else if (d.fid) {
        const f = flashs.find(x => String(x.id) === String(d.fid));
        if (!f) return "";
        if (d.trad === "titre") return f.titre;
        if (d.trad === "contenu" && f.type !== "image" && f.type !== "video") return f.contenu;
    }
    return "";
}

function poserTraduction(el, texte) {
    el.textContent = texte;
    if (el.id === "det-desc") {
        const n = $("det-note-trad");
        if (n) { n.textContent = t("note_trad"); n.hidden = false; }
    }
}

function majMessageTraduction() {
    const m = $("msg-traduction");
    if (!m) return;
    const visible = langueActuelle !== "fr" || echecTrad;
    m.hidden = !visible;
    m.classList.toggle("alerte", echecTrad);
    m.textContent = echecTrad ? t("trad_indisponible") : t("trad_auto");
}

/* Traduit tous les éléments [data-trad] d'une zone : immédiatement si en cache, sinon dès que possible */
function appliquerTraductions(racine) {
    const cible = langueActuelle;
    const taches = [];
    racine.querySelectorAll("[data-trad]").forEach(el => {
        const orig = texteOriginal(el);
        if (!orig) return;
        const suffixe = el.dataset.suffix || "";
        const deja = traductionCachee(orig, cible);
        if (deja !== null) { poserTraduction(el, deja + suffixe); return; }
        if (langueDuTexte(orig) === cible) return;
        taches.push(traduireTexte(orig, cible).then(res => {
            if (res && langueActuelle === cible && el.isConnected) poserTraduction(el, res + suffixe);
        }));
    });
    majMessageTraduction();
    if (taches.length) Promise.all(taches).then(majMessageTraduction);
}

/* ---------- Modales & comptes ---------- */
function fermerModal(id) { $(id).close(); }
function ouvrirModalAdmin() { $("modal-admin").showModal(); }
function ouvrirModalUser(inscription) {
    reinitialiserEtapeCode();
    if (typeof inscription === "boolean" && inscription !== modeInscription) basculerModeUser();
    $("u-code").maxLength = CODE_LONGUEUR;
    $("modal-user").showModal();
}

function basculerModeUser() {
    modeInscription = !modeInscription;
    reinitialiserEtapeCode();
}

/* Affiche la modale selon le mode (connexion / inscription) et l'étape (identifiants / code) */
function majAffichageUser() {
    const code = !!etapeCode;
    $("grp-user-nom").style.display = modeInscription && !code ? "block" : "none";
    $("grp-user-identifiants").style.display = code ? "none" : "block";
    $("grp-user-code").style.display = code ? "block" : "none";
    $("btn-toggle-auth").style.display = code ? "none" : "block";
    $("u-mdp").autocomplete = modeInscription ? "new-password" : "current-password";
    $("titre-user-modal").textContent = code ? "Code de confirmation" : modeInscription ? "Inscription" : "Connexion Annonceur";
    $("btn-valider-user").textContent = code ? "Valider le code" : modeInscription ? "S'inscrire" : "Se connecter";
    $("btn-toggle-auth").textContent = modeInscription ? "Déjà un compte ? Se connecter" : "Pas de compte ? S'inscrire";
}
let minuteurCode = null;
function reinitialiserEtapeCode() {
    etapeCode = null; clearInterval(minuteurCode);
    const c = $("u-code"); if (c) c.value = "";
    majAffichageUser();
}
function passerEtapeCode(id) {
    etapeCode = id;
    $("txt-user-code").textContent = `Un code de ${CODE_LONGUEUR} chiffres a été envoyé ${id.email ? "à l'adresse " + id.email : (CANAL_CODE_TEL === "whatsapp" ? "par WhatsApp au " : "par SMS au ") + id.phone}. Saisissez-le pour confirmer votre compte.`;
    $("u-code").value = "";
    majAffichageUser();
    let reste = 30; const b = $("btn-renvoyer-code");
    b.style.pointerEvents = "none"; b.style.opacity = ".5"; clearInterval(minuteurCode);
    const maj = () => { b.textContent = reste > 0 ? `Renvoyer le code (${reste} s)` : "Renvoyer le code"; if (reste <= 0) { clearInterval(minuteurCode); b.style.pointerEvents = ""; b.style.opacity = ""; } reste--; };
    maj(); minuteurCode = setInterval(maj, 1000);
    $("u-code").focus();
}
async function renvoyerCodeUser() {
    if (!etapeCode) return;
    const { error } = await (etapeCode.email ? sb.auth.resend({ type: "signup", email: etapeCode.email }) : sb.auth.signInWithOtp({ phone: etapeCode.phone, options: { channel: CANAL_CODE_TEL } }));   // resend() ne gère pas WhatsApp : on redemande un code par signInWithOtp
    if (error) return alert("Impossible de renvoyer le code : " + error.message);
    passerEtapeCode(etapeCode);
}
document.addEventListener("DOMContentLoaded", () => { const d = $("modal-user"); if (d) d.addEventListener("close", reinitialiserEtapeCode); });

function majUI() {
    const co = !!utilisateurConnecte;
    chargerFavoris();                       // les favoris appartiennent au compte connecté
    if (!co) modeFavoris = false;           // déconnecté : on quitte la vue « Favoris »
    $("btn-admin-panel").style.display = estAdmin ? "inline-block" : "none";   // l'icône Admin n'est vue que par l'admin
    $("btn-login-user").style.display = co ? "none" : "inline-block";
    $("btn-signup-user").style.display = co ? "none" : "inline-block";
    $("btn-logout").style.display = co ? "inline-block" : "none";
    $("btn-gerer-flash").style.display = estAdmin ? "inline-block" : "none";
    $("label-user-connecte").textContent = co ? `${estAdmin ? "👑 " : ""}${t("bonjour")}, ${utilisateurConnecte.nom} ${estAdmin ? "(Admin)" : ""}` : "";
    majMenuProfil();
    afficherFlashs();
    afficherAnnonces();
    majModeration();
    if (typeof majNav === "function") majNav();
    if (categorieActive === "infos pratiques") afficherInfosPratiques();
}

function ouvrirProfil() {
    if (typeof detailOuvert !== "undefined" && detailOuvert) fermerPageDetail();
    $("modal-profil").showModal();
}
ajoutTrad("btn_creer_profil", "👤 Créer profil", "👤 Create profile", "👤 إنشاء ملف شخصي", "👤 Crear perfil");
ajoutTrad("btn_mon_profil", "👤 Mon profil", "👤 My profile", "👤 ملفي الشخصي", "👤 Mi perfil");
function majMenuProfil() {
    const co = !!utilisateurConnecte, p = $("btn-profil"), h = document.querySelector("#modal-profil h3");
    const cle = co ? "btn_mon_profil" : "btn_creer_profil";
    [p, h].forEach(el => { if (el) { el.dataset.i18n = cle; el.textContent = t(cle); } });
    $("btn-logout-menu").hidden = !co;
}

function ouvrirMenuAdmin() { if (estAdmin) { $("modal-admin-menu").showModal(); majModeration(); } }

/* L'accès à la connexion admin est discret (invisible pour les visiteurs) :
   5 clics rapides sur le titre du site, ou Ctrl+Maj+A, ou l'adresse …/index.html#admin */
function brancherAccesAdmin() {
    const titre = document.querySelector(".brand-title");
    let clics = 0, minuteur;
    if (titre) titre.addEventListener("click", () => {
        clics++;
        clearTimeout(minuteur);
        minuteur = setTimeout(() => { clics = 0; }, 2000);
        if (clics >= 5) { clics = 0; if (!estAdmin) ouvrirModalAdmin(); }
    });
    document.addEventListener("keydown", e => {
        if (e.ctrlKey && e.shiftKey && String(e.key).toLowerCase() === "a") { e.preventDefault(); if (!estAdmin) ouvrirModalAdmin(); }
    });
    if (location.hash === "#admin") {
        history.replaceState(null, "", location.pathname + location.search);
        if (!estAdmin) ouvrirModalAdmin();
    }
}

/* ---------- Nous contacter ---------- */
function ouvrirContact() {
    const z = $("contact-actions");
    const msg = () => ($("ct-nom").value.trim() ? $("ct-nom").value.trim() + " : " : "") + $("ct-msg").value.trim();
    z.innerHTML = "";
    const bouton = (texte, action) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn"; b.textContent = texte; b.onclick = action;
        z.appendChild(b);
    };
    if (CONTACT.whatsapp) bouton(t("contact_wa"), () => window.open("https://wa.me/" + lienTel(CONTACT.whatsapp) + "?text=" + encodeURIComponent(msg()), "_blank", "noopener"));
    if (CONTACT.email) bouton(t("contact_mail"), () => { location.href = "mailto:" + CONTACT.email + "?subject=" + encodeURIComponent(t("contact_sujet")) + "&body=" + encodeURIComponent(msg()); });
    if (CONTACT.telephone) bouton(t("contact_tel") + " " + CONTACT.telephone, () => { location.href = "tel:+" + lienTel(CONTACT.telephone); });
    if (!z.children.length) z.innerHTML = `<p class="petit-info">${esc(t("contact_vide"))}</p>`;
    $("modal-contact").showModal();
}

/* ---------- Flash info ---------- */
/* Premier média d'un flash (nouveaux flashs : medias[], anciens : contenu) */
function flashMedia(f) {
    if (f.type === "image" || f.type === "video") return { type: f.type, url: f.contenu };
    return (f.medias || [])[0] || null;
}

/* Ordre d'apparition selon la priorité choisie par l'admin :
   urgente (3) = en premier ET répétée au milieu du tour ; haute (2) = en premier ; normale (1) = ensuite */
function sequenceFlash() {
    const p = f => Number(f.priorite) || 1;
    const tri = flashs.slice().sort((a, b) => p(b) - p(a));
    const urg = tri.filter(f => p(f) >= 3);
    const reste = tri.filter(f => p(f) < 3);
    if (!urg.length || reste.length < 2) return tri;
    const m = Math.ceil(reste.length / 2);
    return [...urg, ...reste.slice(0, m), ...urg, ...reste.slice(m)];
}

function creerItemFlash(f) {
    const item = document.createElement("div");
    item.className = "marquee-item" + ((Number(f.priorite) || 1) >= 2 ? " flash-prioritaire" : "");
    item.onclick = () => ouvrirDetailFlash(f.id);

    const m = flashMedia(f);
    if (m) {
        const vignette = document.createElement(m.type === "video" ? "video" : "img");
        vignette.className = "flash-thumb";
        vignette.src = m.url;
        if (m.type === "video") { vignette.muted = true; vignette.preload = "metadata"; }
        item.appendChild(vignette);
    }

    const texte = document.createElement("span");
    texte.className = "flash-texte";
    texte.textContent = f.titre;
    texte.dataset.fid = f.id;
    texte.dataset.trad = "titre";
    item.appendChild(texte);

    if (estAdmin) {   // boutons modifier / supprimer visibles seulement pour l'admin
        const bm = document.createElement("button");
        bm.className = "flash-act"; bm.type = "button"; bm.title = "Modifier"; bm.textContent = "✏️";
        bm.onclick = e => { e.stopPropagation(); ouvrirGestionFlash(f.id); };
        const bs = document.createElement("button");
        bs.className = "flash-act"; bs.type = "button"; bs.title = "Supprimer"; bs.textContent = "🗑️";
        bs.onclick = e => { e.stopPropagation(); supprimerFlash(f.id); };
        item.append(bm, bs);
    }
    return item;
}

function construireUniteFlash(seq, copies) {
    const u = document.createElement("div");
    u.className = "marquee-unite";
    for (let i = 0; i < copies; i++) seq.forEach(f => u.appendChild(creerItemFlash(f)));
    return u;
}

/* Bande en boucle continue : le même « tour » est répété deux fois, la bande glisse de la moitié de sa largeur puis recommence sans coupure */
function ajusterVitesseFlash() {
    const c = $("bande-flash");
    const u = c && c.firstElementChild;
    if (!u) return;
    c.style.animationDuration = Math.max(15, (u.offsetWidth || 600) / VITESSE_FLASH) + "s";
}

function afficherFlashs() {
    const c = $("bande-flash");
    c.innerHTML = "";
    const seq = sequenceFlash();
    if (!seq.length) return;

    let u = construireUniteFlash(seq, 1);
    c.appendChild(u);
    const largeurBande = c.parentElement.clientWidth || window.innerWidth;
    const l = u.offsetWidth;
    let copies = l > 1 ? Math.ceil(largeurBande / l) : 2;
    if (seq.some(f => flashMedia(f))) copies++;      // marge : les vignettes n'ont pas encore leur taille finale
    if (copies > 1) { c.innerHTML = ""; u = construireUniteFlash(seq, copies); c.appendChild(u); }
    c.appendChild(construireUniteFlash(seq, copies));

    ajusterVitesseFlash();
    c.querySelectorAll("img.flash-thumb").forEach(i => i.addEventListener("load", ajusterVitesseFlash));
    appliquerTraductions(c);
}

/* Tous les médias d'un flash (anciens flashs : média stocké dans « contenu ») */
function flashTousMedias(f) {
    const liste = [];
    if (f.type === "image" || f.type === "video") liste.push({ type: f.type, url: f.contenu });
    (f.medias || []).forEach(m => liste.push(m));
    return liste;
}

function ouvrirDetailFlash(id) {
    const f = flashs.find(x => String(x.id) === String(id));
    if (!f) return;
    afficherDetailFlash(f, false);
}

function afficherDetailFlash(f, relance) {
    detailCourant = { type: "f", id: f.id };
    const texte = (f.type !== "image" && f.type !== "video" && f.contenu)
        ? `<p class="detail-desc" style="white-space:pre-wrap;" data-fid="${esc(f.id)}" data-trad="contenu">${esc(f.contenu)}</p>` : "";
    const html = `<article class="detail-article">
        <h2 data-fid="${esc(f.id)}" data-trad="titre">${esc(f.titre)}</h2>
        ${texte}
        ${galerieHTML(flashTousMedias(f), i => `ouvrirZoomFlash('${esc(f.id)}', ${i})`)}
    </article>`;
    ouvrirPageDetail(html, t("det_flash"), "flash-" + f.id, relance);
    appliquerTraductions($("contenu-page-detail"));
}

let flashEnEdition = null;   // id du flash en cours de modification (null = ajout)

function rafraichirListeFlash() {
    $("liste-flashs-admin").innerHTML = flashs.length ? flashs.map(f => `
        <div class="flash-admin-ligne${String(f.id) === String(flashEnEdition) ? " en-edition" : ""}">
            <span>${(Number(f.priorite) || 1) >= 3 ? "🔴 " : (Number(f.priorite) || 1) === 2 ? "🟠 " : ""}${esc(f.titre)}</span>
            <button type="button" onclick="modifierFlash('${esc(f.id)}')" title="Modifier">✏️</button>
            <button type="button" onclick="supprimerFlash('${esc(f.id)}')" title="Supprimer">🗑️</button>
        </div>
    `).join("") : "<p>Aucun flash pour le moment.</p>";
}

function modeFlash(edition) {
    $("titre-gerer-flash").textContent = edition ? "Modifier le Flash Info (Admin)" : "Ajouter un Flash Info (Admin)";
    $("btn-valider-flash").textContent = edition ? "Enregistrer les modifications" : "Ajouter au Flash";
    $("btn-annuler-flash").style.display = edition ? "inline-block" : "none";
}

function annulerEditionFlash() {
    flashEnEdition = null;
    $("form-ajouter-flash").reset();
    mediasFlash.length = 0;
    dessinerFlash();
    modeFlash(false);
    rafraichirListeFlash();
}

function ouvrirGestionFlash(id) {
    if (!estAdmin) return;
    annulerEditionFlash();
    $("modal-gerer-flash").showModal();
    if (id !== undefined) modifierFlash(id);
}

function modifierFlash(id) {
    const f = flashs.find(x => String(x.id) === String(id));
    if (!estAdmin || !f) return;
    flashEnEdition = f.id;
    $("f-titre").value = f.titre || "";
    $("f-priorite").value = String(Number(f.priorite) || 1);
    $("f-contenu").value = (f.type === "image" || f.type === "video") ? "" : (f.contenu || "");
    mediasFlash.length = 0;
    // anciens flashs dont le média était stocké dans « contenu »
    if (f.type === "image" || f.type === "video") mediasFlash.push({ type: f.type, url: f.contenu });
    (f.medias || []).forEach(m => mediasFlash.push(m));
    dessinerFlash();
    modeFlash(true);
    rafraichirListeFlash();
    $("f-titre").focus();
}

/* ---------- Médias du Flash (admin) ---------- */
const mediasFlash = [];
const dessinerFlash = brancherZone("drop-flash", "f-fichiers", "apercu-flash", mediasFlash, 10);

/* ---------- Catégories ---------- */
const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/* Trois catégories, chacune affichée sur une bande décorée avec son logo (voir la ligne « Catégories ») :
   Techniciens & Artisans · Transport & logistique · Produits & matériels
   Les annonces plus anciennes (Services, Commerce, Véhicules…) y sont rattachées automatiquement
   d'après leur sous-catégorie ; le reste (ex. anciennes annonces Logement ou Formation) n'apparaît que sous « Toutes ». */
const CLE_ART = "artisans", CLE_LOG = "transport & logistique";
const CLE_PROD = "produits & materiels";
const CATS_CONNUES = [CLE_ART, CLE_LOG, CLE_PROD, "autres", "infos pratiques"];
const ALIAS_CATS = { "divers": "autres", "artisan": CLE_ART, "techniciens & artisans": CLE_ART, "techniciens et artisans": CLE_ART, "technicians & artisans": CLE_ART, "vehicules": CLE_LOG, "logistique": CLE_LOG, "transport": CLE_LOG, "transports": CLE_LOG, "transport et logistique": CLE_LOG, "transport&logistique": CLE_LOG, "commerce": CLE_PROD, "produits": CLE_PROD, "materiel": CLE_PROD, "materiels": CLE_PROD, "produits et materiels": CLE_PROD, "produits&materiels": CLE_PROD };

/* Ramène une catégorie (ancienne ou saisie librement) à une clé connue ; le reste tombe dans « autres » */
function cleCategorie(c) {
    const n = norm(c);
    const k = ALIAS_CATS[n] || n;
    return CATS_CONNUES.includes(k) ? k : "autres";
}

/* Sous-catégories : [français (valeur enregistrée), anglais, arabe] */
const SC = {
    "Plombier": ["Plombier", "Plumber", "سباك"],
    "Électricien": ["Électricien", "Electrician", "كهربائي"],
    "Maçon": ["Maçon", "Mason", "بنّاء"],
    "Peintre": ["Peintre", "Painter", "صباغ"],
    "Carreleur et zellige": ["Carreleur et zellige", "Tiler & zellige", "مبلّط وزليج"],
    "Menuisier": ["Menuisier", "Carpenter", "نجار"],
    "Soudeur et ferronnier": ["Soudeur et ferronnier", "Welder & metalworker", "لحّام وحدّاد"],
    "Plâtrier": ["Plâtrier", "Plasterer", "جبّاس"],
    "Mécanicien": ["Mécanicien", "Mechanic", "ميكانيكي"],
    "Climatisation et froid": ["Climatisation et froid", "Air conditioning & cooling", "تكييف وتبريد"],
    "Serrurier": ["Serrurier", "Locksmith", "قفّال"],
    "Vitrier et aluminium": ["Vitrier et aluminium", "Glazier & aluminium", "زجّاج وألمنيوم"],
    "Couturier et tailleur": ["Couturier et tailleur", "Tailor", "خيّاط"],
    "Coiffure et beauté": ["Coiffure et beauté", "Hair & beauty", "حلاقة وتجميل"],
    "Ménage et nettoyage": ["Ménage et nettoyage", "Cleaning", "تنظيف وخدمة المنازل"],
    "Jardinage": ["Jardinage", "Gardening", "بستنة"],
    "Réparation électroménager": ["Réparation électroménager", "Appliance repair", "إصلاح الأجهزة المنزلية"],
    "Réparation téléphone et informatique": ["Réparation téléphone et informatique", "Phone & computer repair", "إصلاح الهواتف والحواسيب"],
    "Artisanat traditionnel": ["Artisanat traditionnel", "Traditional crafts", "صناعة تقليدية"],
    "Traiteur et fêtes": ["Traiteur et fêtes", "Catering & events", "متعهد حفلات ومناسبات"],
    "Photographe": ["Photographe", "Photographer", "مصوّر"],
    "Bâtiment et travaux": ["Bâtiment et travaux", "Construction & works", "بناء وأشغال"],
    "Réparation": ["Réparation", "Repairs", "إصلاح"],
    "Artisanat": ["Artisanat", "Crafts", "حِرَف تقليدية"],
    "Santé et beauté": ["Santé et beauté", "Health & beauty", "صحة وجمال"],
    "Événements": ["Événements", "Events", "مناسبات"],
    "Soutien scolaire": ["Soutien scolaire", "School support", "دعم مدرسي"],
    "Cours particuliers": ["Cours particuliers", "Private lessons", "دروس خصوصية"],
    "Langues": ["Langues", "Languages", "لغات"],
    "Informatique": ["Informatique", "Computing", "معلوميات"],
    "Formation professionnelle": ["Formation professionnelle", "Vocational training", "تكوين مهني"],
    "Auto-école": ["Auto-école", "Driving school", "مدرسة السياقة"],
    "Musique et arts": ["Musique et arts", "Music & arts", "موسيقى وفنون"],
    "Sport et coaching": ["Sport et coaching", "Sport & coaching", "رياضة وتدريب"],
    "Centres et écoles privées": ["Centres et écoles privées", "Schools & centres", "مدارس ومراكز"],
    "Vente": ["Vente", "For sale", "بيع"],
    "Location": ["Location", "For rent", "كراء"],
    "Location vacances": ["Location vacances", "Holiday rentals", "كراء العطل"],
    "Colocation": ["Colocation", "Flatshare", "سكن مشترك"],
    "Terrains": ["Terrains", "Land", "أراضٍ"],
    "Locaux commerciaux": ["Locaux commerciaux", "Commercial premises", "محلات تجارية"],
    "Voitures": ["Voitures", "Cars", "سيارات"],
    "Motos": ["Motos", "Motorbikes", "دراجات نارية"],
    "Camions et utilitaires": ["Camions et utilitaires", "Trucks & vans", "شاحنات وسيارات نفعية"],
    "Pièces et accessoires": ["Pièces et accessoires", "Parts & accessories", "قطع غيار وإكسسوارات"],
    "Vélos": ["Vélos", "Bikes", "دراجات هوائية"],
    "Transport et déménagement": ["Transport et déménagement", "Transport & moving", "نقل وترحيل"],
    "Taxi et chauffeur": ["Taxi et chauffeur", "Taxi & driver", "طاكسي وسائق"],
    "Location de voitures": ["Location de voitures", "Car rental", "كراء السيارات"],
    "Livraison": ["Livraison", "Delivery", "توصيل"],
    "Navettes aéroport et port": ["Navettes aéroport et port", "Airport & port shuttles", "نقل من وإلى المطار والميناء"],
    "Transport touristique et excursions": ["Transport touristique et excursions", "Tourist transport & excursions", "نقل سياحي ورحلات"],
    "Transport scolaire et du personnel": ["Transport scolaire et du personnel", "School & staff transport", "نقل مدرسي ونقل المستخدمين"],
    "Transport de marchandises": ["Transport de marchandises", "Freight transport", "نقل البضائع"],
    "Transport frigorifique": ["Transport frigorifique", "Refrigerated transport", "نقل مبرد"],
    "Transport de matériaux et benne": ["Transport de matériaux et benne", "Materials & tipper transport", "نقل المواد وشاحنات القلاب"],
    "Transport international": ["Transport international", "International transport", "نقل دولي"],
    "Transport exceptionnel et grutage": ["Transport exceptionnel et grutage", "Heavy haulage & crane hire", "نقل استثنائي ورافعات"],
    "Stockage et entrepôts": ["Stockage et entrepôts", "Storage & warehousing", "تخزين ومستودعات"],
    "Transit et dédouanement": ["Transit et dédouanement", "Freight forwarding & customs", "العبور والتخليص الجمركي"],
    "Colis et groupage international": ["Colis et groupage international", "International parcels & groupage", "طرود وتجميع دولي"],
    "Emballage et manutention": ["Emballage et manutention", "Packing & handling", "تغليف وشحن وتفريغ"],
    "Location de camions et engins": ["Location de camions et engins", "Truck & machinery rental", "كراء الشاحنات والآليات"],
    "Matériaux de construction": ["Matériaux de construction", "Building materials", "مواد البناء"],
    "Outillage et matériel pro": ["Outillage et matériel pro", "Tools & pro equipment", "أدوات ومعدات مهنية"],
    "Électroménager": ["Électroménager", "Home appliances", "أجهزة منزلية"],
    "Informatique et téléphones": ["Informatique et téléphones", "Computers & phones", "معلوميات وهواتف"],
    "Meubles et décoration": ["Meubles et décoration", "Furniture & decor", "أثاث وديكور"],
    "Matériel agricole": ["Matériel agricole", "Farm equipment", "معدات فلاحية"],
    "Vêtements et chaussures": ["Vêtements et chaussures", "Clothing & shoes", "ملابس وأحذية"],
    "Alimentation et produits locaux": ["Alimentation et produits locaux", "Food & local products", "مواد غذائية ومنتوجات محلية"],
    "Autres produits": ["Autres produits", "Other products", "منتوجات أخرى"]
};

const ES_SC = {
 "Plombier": "Fontanero",
 "Électricien": "Electricista",
 "Maçon": "Albañil",
 "Peintre": "Pintor",
 "Carreleur et zellige": "Solador y zellige",
 "Menuisier": "Carpintero",
 "Soudeur et ferronnier": "Soldador y herrero",
 "Plâtrier": "Yesero",
 "Mécanicien": "Mecánico",
 "Climatisation et froid": "Climatización y refrigeración",
 "Serrurier": "Cerrajero",
 "Vitrier et aluminium": "Cristalero y aluminio",
 "Couturier et tailleur": "Modista y sastre",
 "Coiffure et beauté": "Peluquería y belleza",
 "Ménage et nettoyage": "Limpieza y hogar",
 "Jardinage": "Jardinería",
 "Réparation électroménager": "Reparación de electrodomésticos",
 "Réparation téléphone et informatique": "Reparación de móviles e informática",
 "Artisanat traditionnel": "Artesanía tradicional",
 "Traiteur et fêtes": "Catering y fiestas",
 "Photographe": "Fotógrafo",
 "Bâtiment et travaux": "Construcción y obras",
 "Réparation": "Reparación",
 "Artisanat": "Artesanía",
 "Santé et beauté": "Salud y belleza",
 "Événements": "Eventos",
 "Soutien scolaire": "Refuerzo escolar",
 "Cours particuliers": "Clases particulares",
 "Langues": "Idiomas",
 "Informatique": "Informática",
 "Formation professionnelle": "Formación profesional",
 "Auto-école": "Autoescuela",
 "Musique et arts": "Música y artes",
 "Sport et coaching": "Deporte y coaching",
 "Centres et écoles privées": "Centros y escuelas privadas",
 "Vente": "Venta",
 "Location": "Alquiler",
 "Location vacances": "Alquiler vacacional",
 "Colocation": "Piso compartido",
 "Terrains": "Terrenos",
 "Locaux commerciaux": "Locales comerciales",
 "Voitures": "Coches",
 "Motos": "Motos",
 "Camions et utilitaires": "Camiones y furgonetas",
 "Pièces et accessoires": "Piezas y accesorios",
 "Vélos": "Bicicletas",
 "Transport et déménagement": "Transporte y mudanzas",
 "Taxi et chauffeur": "Taxi y conductor",
 "Location de voitures": "Alquiler de coches",
 "Livraison": "Reparto a domicilio",
 "Navettes aéroport et port": "Traslados a aeropuerto y puerto",
 "Transport touristique et excursions": "Transporte turístico y excursiones",
 "Transport scolaire et du personnel": "Transporte escolar y de personal",
 "Transport de marchandises": "Transporte de mercancías",
 "Transport frigorifique": "Transporte frigorífico",
 "Transport de matériaux et benne": "Transporte de materiales y volquetes",
 "Transport international": "Transporte internacional",
 "Transport exceptionnel et grutage": "Transporte especial y grúas",
 "Stockage et entrepôts": "Almacenaje y naves",
 "Transit et dédouanement": "Tránsito y despacho de aduanas",
 "Colis et groupage international": "Paquetería y grupaje internacional",
 "Emballage et manutention": "Embalaje y manipulación",
 "Location de camions et engins": "Alquiler de camiones y maquinaria",
 "Matériaux de construction": "Materiales de construcción",
 "Outillage et matériel pro": "Herramientas y equipo profesional",
 "Électroménager": "Electrodomésticos",
 "Informatique et téléphones": "Informática y teléfonos",
 "Meubles et décoration": "Muebles y decoración",
 "Matériel agricole": "Maquinaria agrícola",
 "Vêtements et chaussures": "Ropa y calzado",
 "Alimentation et produits locaux": "Alimentación y productos locales",
 "Autres produits": "Otros productos"
};
Object.keys(SC).forEach(k => { SC[k][3] = ES_SC[k] || SC[k][1]; });

/* Les bandes. Chaque section regroupe des sous-catégories ; une seule section = pas de titre de section.
   « anciennes » : sous-catégories qui ne sont plus proposées mais dont les annonces restent bien classées. */
const GROUPES = [
    { cle: CLE_ART, theme: "art", nom: { fr: "Techniciens & Artisans", en: "Technicians & Artisans", ar: "تقنيون وحرفيون", es: "Técnicos y Artesanos" },
      anciennes: ["Bâtiment et travaux", "Réparation", "Artisanat", "Santé et beauté", "Événements"],
      sections: [ { id: "artisans", titre: null, subs: ["Plombier", "Électricien", "Maçon", "Peintre", "Carreleur et zellige", "Menuisier", "Soudeur et ferronnier", "Plâtrier", "Mécanicien", "Climatisation et froid", "Serrurier", "Vitrier et aluminium", "Couturier et tailleur", "Coiffure et beauté", "Ménage et nettoyage", "Jardinage", "Réparation électroménager", "Réparation téléphone et informatique", "Artisanat traditionnel", "Traiteur et fêtes", "Photographe"] } ] },
    { cle: CLE_LOG, theme: "log", nom: { fr: "Transport & logistique", en: "Transport & logistics", ar: "نقل ولوجستيك", es: "Transporte y logística" }, anciennes: ["Vélos"],
      sections: [
        { id: "transport_personnes", icone: "🚕", titre: { fr: "Transport de personnes", en: "Passenger transport", ar: "نقل الأشخاص", es: "Transporte de personas" }, subs: ["Taxi et chauffeur", "Navettes aéroport et port", "Transport touristique et excursions", "Transport scolaire et du personnel"] },
        { id: "transport_marchandises", icone: "🚛", titre: { fr: "Transport de marchandises", en: "Freight transport", ar: "نقل البضائع", es: "Transporte de mercancías" }, subs: ["Transport de marchandises", "Transport frigorifique", "Transport de matériaux et benne", "Transport international", "Transport exceptionnel et grutage"] },
        { id: "logistique", icone: "📦", titre: { fr: "Logistique & livraison", en: "Logistics & delivery", ar: "اللوجستيك والتوصيل", es: "Logística y reparto" }, subs: ["Livraison", "Transport et déménagement", "Emballage et manutention", "Stockage et entrepôts", "Transit et dédouanement", "Colis et groupage international"] },
        { id: "vehicules", icone: "🚗", titre: { fr: "Véhicules & location", en: "Vehicles & rental", ar: "المركبات والكراء", es: "Vehículos y alquiler" }, subs: ["Location de voitures", "Location de camions et engins", "Voitures", "Motos", "Camions et utilitaires", "Pièces et accessoires"] }
      ] },
    { cle: CLE_PROD, theme: "prod", nom: { fr: "Produits & matériels", en: "Products & equipment", ar: "منتجات ومعدات", es: "Productos y equipos" }, anciennes: [],
      sections: [ { id: "produits", titre: null, subs: ["Matériaux de construction", "Outillage et matériel pro", "Électroménager", "Informatique et téléphones", "Meubles et décoration", "Matériel agricole", "Vêtements et chaussures", "Alimentation et produits locaux", "Autres produits"] } ] }
];

const SOUS_CATS = {
    "infos pratiques": [["Horaires de prière", "Prayer times", "أوقات الصلاة", "Horarios de oración"], ["Trains", "Trains", "القطارات", "Trenes"], ["Pharmacies de garde", "On-duty pharmacies", "الصيدليات المناوبة", "Farmacias de guardia"], ["Météo", "Weather", "الطقس", "Tiempo"], ["Numéros utiles", "Useful numbers", "أرقام مفيدة", "Números útiles"], ["Sites officiels", "Official websites", "مواقع رسمية", "Sitios oficiales"]]
};
const SOUS_SECTION = {}, SOUS_GROUPE = {};
GROUPES.forEach(g => {
    SOUS_CATS[g.cle] = [];
    g.sections.forEach(sec => sec.subs.forEach(n => { SOUS_CATS[g.cle].push(SC[n]); SOUS_SECTION[norm(n)] = sec.id; SOUS_GROUPE[norm(n)] = g; }));
    g.anciennes.forEach(n => { SOUS_CATS[g.cle].push(SC[n]); SOUS_GROUPE[norm(n)] = g; });
});

/* Rattache une annonce (ancienne ou récente) à l'une des trois catégories, d'après sa sous-catégorie puis son ancienne catégorie.
   Renvoie le NOM FRANÇAIS affiché (cleCategorie() le ramène à la clé). */
const SOUS_EMPLOI = ["offres d'emploi", "demandes d'emploi", "stages", "freelance"];
function nomGroupeAnnonce(a) {
    const sous = norm(a.sousCategorie), ancienne = norm(a.categorie);
    const nomDe = cle => GROUPES.find(x => x.cle === cle).nom.fr;
    if (sous && SOUS_GROUPE[sous]) return SOUS_GROUPE[sous].nom.fr;
    const autreSous = sousListe(a).map(norm).find(x => SOUS_GROUPE[x]);
    if (autreSous) return SOUS_GROUPE[autreSous].nom.fr;
    if (ancienne === "vehicules") return nomDe(CLE_LOG);
    if (ancienne === "commerce") return nomDe(CLE_PROD);
    if (ancienne === "services" && !SOUS_EMPLOI.includes(sous)) return nomDe(CLE_ART);
    const g = GROUPES.find(x => norm(x.nom.fr) === ancienne);
    return g ? g.nom.fr : "Autres";   // les anciennes annonces Logement / Formation n'ont plus de bande : visibles sous « Toutes »
}

/* À la publication : la base de données garde ses catégories d'origine (Services, Commerce) ;
   on choisit celle qui correspond à la sous-catégorie, et nomGroupeAnnonce() refait le lien à l'affichage. */
const SOUS_VENTE_VEHICULES = ["voitures", "motos", "camions et utilitaires", "pieces et accessoires", "velos"];
function categorieDbPour(nomGroupe, sous) {
    const cle = cleCategorie(nomGroupe);
    if (SOUS_SECTION[norm(sous)] === "produits" || cle === CLE_PROD) return "Commerce";
    if (cle === CLE_LOG) return SOUS_VENTE_VEHICULES.includes(norm(sous)) ? "Commerce" : "Services";   // vente de véhicules = Commerce ; transport, logistique, location = Services
    return "Services";
}

/* Options d'une liste de sous-catégories, avec des groupes (Personnes / Marchandises / Logistique / Véhicules) quand la catégorie en a plusieurs */
function optionsSousCat(cle) {
    const g = GROUPES.find(x => x.cle === cle);
    const opt = x => `<option value="${esc(x[0])}">${esc(x[idxLangue()])}</option>`;
    if (!g) return (SOUS_CATS[cle] || []).map(opt).join("");
    if (g.sections.length === 1) return g.sections[0].subs.map(n => opt(SC[n])).join("");
    return g.sections.map(sec => `<optgroup label="${esc(sec.titre[langueActuelle] || sec.titre.fr)}">${sec.subs.map(n => opt(SC[n])).join("")}</optgroup>`).join("");
}

const idxLangue = () => ({ fr: 0, en: 1, ar: 2, es: 3 }[langueActuelle] ?? 0);
/* Tableaux de données à 3 langues (météo, sites officiels) : l'espagnol y retombe sur l'anglais */
const idxBase = () => { const i = idxLangue(); return i === 3 ? 1 : i; };
const ES_T = {
 " » ? ": " » → ",
 "Contacter": "Contactar",
 "Aucun numéro renseigné.": "No se ha indicado ningún número.",
 "Aucune catégorie évidente : recherche par mot clé.": "Ninguna categoría evidente: búsqueda por palabra clave.",
 "Chercher": "Buscar",
 "Contact indisponible pour le moment. Réessayez plus tard.": "Contacto no disponible por el momento. Inténtalo más tarde.",
 "Effacer les filtres": "Borrar los filtros",
 "Numéro invalide. Exemple : 06 12 34 56 78 ou +212 6 12 34 56 78.": "Número no válido. Ejemplo: 06 12 34 56 78 o +212 6 12 34 56 78.",
 "Prix (DH)": "Precio (MAD)",
 "Quartier (facultatif)": "Barrio (opcional)",
 "Quartier": "Barrio",
 "Retirer le filtre": "Quitar el filtro",
 "Région": "Región",
 "Résultats pour « ": "Resultados para «",
 "Secteur": "Sector",
 "Tous": "Todos",
 "Tout voir": "Ver todo",
 "Toutes les annonces": "Todos los anuncios",
 "Toutes les catégories": "Todas las categorías",
 "Toutes les sous-catégories": "Todas las subcategorías",
 "Toutes les villes": "Todas las ciudades",
 "ex : plombier, kra dar, إصلاح هاتف…": "p. ej.: fontanero, piso en alquiler, reparar móvil…",
 "Écrivez ce que vous cherchez, dans votre langue (français, English, العربية, darija).": "Escribe lo que buscas en tu idioma (francés, inglés, árabe, darija).",
 "— Choisir —": "— Elegir —",
 "📷 Prendre une photo (7 max)": "📷 Hacer una foto (máx. 7)",
 "🙋 Demander un service": "🙋 Solicitar un servicio"
};
const ES_T_P = {
 "Ouvrez le menu du navigateur": "Abre el menú del navegador (⋮ o el icono de instalación de la barra de direcciones) y elige «Instalar la aplicación» o «Añadir a la pantalla de inicio». Si estás en Facebook o Instagram, abre primero el sitio en tu navegador.",
 "Sur iPhone : ouvrez le site": "En iPhone: abre el sitio en Safari, toca «Compartir» y luego «Añadir a pantalla de inicio»."
};
const esDe = fr => { if (ES_T[fr] !== undefined) return ES_T[fr]; const p = Object.keys(ES_T_P).find(k => String(fr).startsWith(k)); return p ? ES_T_P[p] : undefined; };
const ES_CHAMPS = {
 "surface": "Superficie (m²)",
 "chambres": "Habitaciones",
 "meuble": "Amueblado",
 "marque": "Marca",
 "modele": "Modelo",
 "annee": "Año",
 "km": "Kilometraje (km)",
 "carburant": "Combustible",
 "boite": "Caja de cambios",
 "cylindree": "Cilindrada (cc)",
 "stockage": "Almacenamiento (GB)",
 "ram": "RAM (GB)",
 "etat": "Estado",
 "contrat": "Contrato",
 "mode": "Modalidad",
 "niveau": "Nivel"
};
const ES_OPT = {
 "Oui": "Sí",
 "Non": "No",
 "Essence": "Gasolina",
 "Diesel": "Diésel",
 "Hybride": "Híbrido",
 "Électrique": "Eléctrico",
 "Manuelle": "Manual",
 "Automatique": "Automática",
 "Neuf": "Nuevo",
 "Occasion": "Usado",
 "CDI": "Indefinido",
 "CDD": "Temporal",
 "Temps partiel": "Media jornada",
 "Présentiel": "Presencial",
 "En ligne": "En línea"
};

/* Une annonce peut avoir plusieurs sous-catégories : la principale (colonne sous_categorie) + les autres (attributs.sous_multi) */
function sousListe(a) {
    const m = a && a.attributs && Array.isArray(a.attributs.sous_multi) ? a.attributs.sous_multi : [];
    return [...new Set([a && a.sousCategorie, ...m].filter(Boolean))];
}
function aSousCat(a, s) { return sousListe(a).some(x => norm(x) === norm(s)); }
function libSousAnnonce(a, catCle, court) {
    const l = sousListe(a).map(x => nomSousCat(catCle, x));
    const autre = a && a.attributs && a.attributs.sous_autre ? String(a.attributs.sous_autre) : "";
    if (autre) l.push(autre);
    if (!l.length) return "";
    return court && l.length > 1 ? l[0] + " +" + (l.length - 1) : l.join(", ");
}

function nomSousCat(catCle, fr) {
    const l = (SOUS_CATS[catCle] || []).find(x => norm(x[0]) === norm(fr)) || Object.values(SC).find(x => norm(x[0]) === norm(fr));
    return l ? l[idxLangue()] : fr;
}

function filtrerParCategorie(liste) {
    if (categorieActive === "toutes") return liste;
    let r = liste.filter(a => cleCategorie(a.categorie) === categorieActive);
    // « Infos pratiques » : les sous-catégories pilotent les blocs d'infos, pas le filtre des annonces
    if (sousCategorieActive && categorieActive !== "infos pratiques") r = r.filter(a => aSousCat(a, sousCategorieActive));
    return r;
}

/* Noms de catégories affichés selon la langue (les clés internes restent en français) */
const CATS_AFFICHAGE = {
    fr: { "toutes": "Toutes", [CLE_ART]: "Techniciens & Artisans", [CLE_LOG]: "Transport & logistique", "infos pratiques": "Infos pratiques", "autres": "Autres", [CLE_PROD]: "Produits & matériels" },
    en: { "toutes": "All", [CLE_ART]: "Technicians & Artisans", [CLE_LOG]: "Transport & logistics", "infos pratiques": "Useful info", "autres": "Other", [CLE_PROD]: "Products & equipment" },
    ar: { "toutes": "الكل", [CLE_ART]: "تقنيون وحرفيون", [CLE_LOG]: "نقل ولوجستيك", "infos pratiques": "معلومات مفيدة", "autres": "أخرى", [CLE_PROD]: "منتجات ومعدات" },
    es: { "toutes": "Todas", [CLE_ART]: "Técnicos y Artesanos", [CLE_LOG]: "Transporte y logística", "infos pratiques": "Información útil", "autres": "Otros", [CLE_PROD]: "Productos y equipos" }
};
const ICONES_CATS = { "toutes": "🏠", [CLE_ART]: "🛠️", [CLE_LOG]: "🚚", "infos pratiques": "ℹ️", "autres": "📦", [CLE_PROD]: "🛒" };

const nomCategorie = c => langueActuelle === "fr" ? c : (CATS_AFFICHAGE[langueActuelle][cleCategorie(c)] || c);

function majTitresCategories() {
    document.querySelectorAll(".categorie-btn").forEach(b => {
        const cle = b.dataset.categorie === "toutes" ? "toutes" : cleCategorie(b.dataset.categorie);
        const libelle = CATS_AFFICHAGE[langueActuelle][cle];
        const n = b.firstChild;
        if (n && n.nodeType === 3) n.nodeValue = libelle;
        else b.insertBefore(document.createTextNode(libelle), b.firstChild);
    });
}

/* ---------- Recherche ---------- */
/* Garde les annonces contenant tous les mots saisis (sans accents ni majuscules) */
function rechercher(liste) {
    const mots = norm(termeRecherche).split(/\s+/).filter(Boolean);
    if (!mots.length) return liste;
    return liste.filter(a => {
        const texte = norm([a.titre, a.description, a.ville, a.categorie, a.sousCategorie, (a.attributs || {}).sous_autre].join(" "));
        return mots.every(m => texte.includes(m));
    });
}

function brancherRecherche() {
    const champ = $("champ-recherche"), effacer = $("btn-effacer-recherche");
    const filtres = $("recherche-bar"), bouton = $("btn-rechercher");
    if (!champ || !effacer) return;

    function majRecherche() {
        termeRecherche = champ.value;
        effacer.style.display = champ.value ? "block" : "none";
        afficherAnnonces();
    }

    // Le bouton de filtres ouvre / ferme la recherche avancée (catégorie, ville, quartier…) ; le texte saisi est conservé
    function basculerFiltres(afficher) {
        if (!filtres || !bouton) return;
        filtres.hidden = !afficher;
        bouton.setAttribute("aria-expanded", afficher);
        bouton.classList.toggle("ouvert", afficher);
        afficherAnnonces();
    }

    if (bouton && filtres) bouton.addEventListener("click", () => basculerFiltres(filtres.hidden));
    champ.addEventListener("input", majRecherche);
    champ.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (champ.value) { champ.value = ""; majRecherche(); }
        else if (filtres && !filtres.hidden) basculerFiltres(false);
    });
    effacer.addEventListener("click", () => { champ.value = ""; majRecherche(); champ.focus(); });
}

function choisirCategorie(cle, sous) {
    categorieActive = cle === "toutes" ? "toutes" : cleCategorie(cle);
    sousCategorieActive = categorieActive === "toutes" ? null : (sous || null);
    document.querySelectorAll(".categorie-btn").forEach(b => {
        const actif = b.dataset.categorie === "toutes" ? categorieActive === "toutes" : cleCategorie(b.dataset.categorie) === categorieActive;
        b.classList.toggle("active", actif);
        b.setAttribute("aria-pressed", actif);
    });
    fermerMenuSousCat();
    afficherInfosPratiques();
    afficherAnnonces();
}

/* Remplace l'ancien compteur : une flèche ? apparaît sur les catégories qui ont des sous-catégories */
function majFleches() {
    document.querySelectorAll(".categorie-btn").forEach(b => {
        const cle = b.dataset.categorie === "toutes" ? "toutes" : cleCategorie(b.dataset.categorie);
        if (!SOUS_CATS[cle] || b.querySelector(".cat-arrow")) return;
        const f = document.createElement("span");
        f.className = "cat-arrow";
        f.setAttribute("role", "button");
        f.setAttribute("aria-haspopup", "true");
        f.setAttribute("aria-expanded", "false");
        f.title = t("sous_aria");
        f.textContent = "\u25BE";
        b.appendChild(f);
        b.classList.add("a-sous");
    });
}

let menuSousCat = null;

let fondSousCat = null;
function fermerMenuSousCat() {
    if (menuSousCat) menuSousCat.hidden = true;
    if (fondSousCat) fondSousCat.hidden = true;
    document.documentElement.classList.remove("souscat-ouvert");
    document.querySelectorAll(".cat-arrow.ouvert").forEach(a => { a.classList.remove("ouvert"); a.setAttribute("aria-expanded", "false"); });
}

function ouvrirMenuSousCat(btn) {
    const cle = cleCategorie(btn.dataset.categorie);
    const subs = SOUS_CATS[cle];
    if (!subs) return;
    if (!menuSousCat) {
        menuSousCat = document.createElement("div");
        menuSousCat.id = "menu-souscat";
        menuSousCat.className = "souscat-menu";
        menuSousCat.setAttribute("role", "menu");
        menuSousCat.hidden = true;
        document.body.appendChild(menuSousCat);
        menuSousCat.addEventListener("click", e => {
            const b = e.target.closest("button");
            if (b) choisirCategorie(menuSousCat.dataset.cat, b.dataset.sous || null);
        });
    }
    const dejaOuvert = !menuSousCat.hidden && menuSousCat.dataset.cat === cle;
    fermerMenuSousCat();
    if (dejaOuvert) return;

    menuSousCat.dataset.cat = cle;
    const actifSous = categorieActive === cle ? sousCategorieActive : null;
    menuSousCat.innerHTML = subs.map(x => `<button type="button" role="menuitem" class="${actifSous && norm(actifSous) === norm(x[0]) ? "actif" : ""}" data-sous="${esc(x[0])}">${esc(x[idxLangue()])}</button>`).join("");

    const fl = btn.querySelector(".cat-arrow");
    if (fl) { fl.classList.add("ouvert"); fl.setAttribute("aria-expanded", "true"); }
    if (!fondSousCat) {
        fondSousCat = document.createElement("div");
        fondSousCat.className = "souscat-fond";
        fondSousCat.addEventListener("click", fermerMenuSousCat);
        fondSousCat.addEventListener("touchmove", e => e.preventDefault(), { passive: false });
        document.body.insertBefore(fondSousCat, menuSousCat);
    }
    fondSousCat.hidden = false;
    document.documentElement.classList.add("souscat-ouvert");
    menuSousCat.hidden = false;
    const r = btn.getBoundingClientRect();
    const w = menuSousCat.offsetWidth;
    let left = document.dir === "rtl" ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    menuSousCat.style.left = left + "px";
    menuSousCat.style.top = (r.bottom + 6) + "px";
    menuSousCat.style.maxHeight = Math.max(160, window.innerHeight - r.bottom - 20) + "px";
}

function majFiltreActif() {
    const z = $("filtre-actif");
    if (!z) return;
    if (categorieActive === "toutes" || !sousCategorieActive) { z.hidden = true; z.innerHTML = ""; return; }
    z.hidden = false;
    z.innerHTML = `${esc(t("filtre"))} : <strong>${esc(CATS_AFFICHAGE[langueActuelle][categorieActive])} › ${esc(nomSousCat(categorieActive, sousCategorieActive))}</strong> ` +
        `<button type="button" onclick="choisirCategorie(categorieActive)" title="${esc(t("retirer_filtre"))}" aria-label="${esc(t("retirer_filtre"))}">&times;</button>`;
}

function brancherCategories() {
    const barre = document.querySelector(".categories-container");
    if (!barre) return;
    barre.addEventListener("click", e => {
        const b = e.target.closest(".categorie-btn");
        if (!b) return;
        if (e.target.closest(".cat-arrow")) { e.stopPropagation(); ouvrirMenuSousCat(b); return; }
        choisirCategorie(b.dataset.categorie);
    });
    barre.addEventListener("keydown", e => {
        const b = e.target.closest(".categorie-btn");
        if (b && e.key === "ArrowDown" && SOUS_CATS[cleCategorie(b.dataset.categorie)]) { e.preventDefault(); ouvrirMenuSousCat(b); }
    });
    barre.addEventListener("scroll", fermerMenuSousCat);
    document.addEventListener("click", e => { if (!e.target.closest(".souscat-menu, .cat-arrow")) fermerMenuSousCat(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") fermerMenuSousCat(); });
    window.addEventListener("resize", fermerMenuSousCat);
    majFleches();
}

/* ---------- Affichage des annonces ---------- */
function mediaHTML(m, id) {
    if (!m) return `<div style="color:#fff;font-size:13px;">${t("pas_image")}</div>`;
    return m.type === "video"
        ? `<video src="${esc(m.url)}" class="carrousel-media" id="media-${esc(id)}" controls></video>`
        : `<img src="${esc(m.url)}" class="carrousel-media" id="media-${esc(id)}" alt="" style="object-fit:cover;">`;
}

const formatPrix = p => (p || p === 0) && p !== ""
    ? Number(p).toLocaleString(({ en: "en-US", es: "es-ES" }[langueActuelle] || "fr-FR")) + " " + t("devise")
    : t("prix_non_specifie");

const BOITE_SVG = `<svg class="vide-boite" viewBox="0 0 170 140" aria-hidden="true"><ellipse cx="85" cy="122" rx="66" ry="10" fill="#d6e8f8" opacity=".7"/><path d="M85 4v16M57 12l8 13M113 12l-8 13" stroke="#13b5c9" stroke-width="5" stroke-linecap="round"/><path d="M30 66 85 88l55-22v40L85 130 30 106z" fill="#e3f1fc" stroke="#0e5a9c" stroke-width="4.5" stroke-linejoin="round"/><path d="M85 88v42" stroke="#0e5a9c" stroke-width="4.5"/><path d="M30 66 85 46l55 20-55 22z" fill="#bfe0f7" stroke="#0e5a9c" stroke-width="4.5" stroke-linejoin="round"/><path d="M30 66 18 48l50-18 17 16z" fill="#fff" stroke="#0e5a9c" stroke-width="4.5" stroke-linejoin="round"/><path d="M140 66l12-18-50-18-17 16z" fill="#fff" stroke="#0e5a9c" stroke-width="4.5" stroke-linejoin="round"/></svg>`;

ajoutTrad("rail_prem", "Notre sélection premium", "Our premium selection", "اختيارنا المميز", "Nuestra selección premium");
ajoutTrad("rail_art", "Sélections techniciens & artisans", "Technicians & artisans selections", "اختيارات التقنيين والحرفيين", "Selecciones de técnicos y artesanos");
ajoutTrad("rail_log", "Sélections transport & logistique", "Transport & logistics selections", "اختيارات النقل واللوجستيك", "Selecciones de transporte y logística");
ajoutTrad("rail_prod", "Sélections produits & matériels", "Products & equipment selections", "اختيارات المنتجات والمعدات", "Selecciones de productos y equipos");
ajoutTrad("rail_autres", "Autres sélections", "Other selections", "اختيارات أخرى", "Otras selecciones");
const RAILS = [[CLE_ART, "rail_art"], [CLE_LOG, "rail_log"], [CLE_PROD, "rail_prod"], ["autres", "rail_autres"]];

/* Une annonce = une carte (photo en haut, détails dessous) */
function carteAnnonce(a) {
        const id = `'${esc(a.id)}'`;
        const carte = document.createElement("div");
        carte.className = "carte-annonce" + (a.premium ? " premium" : "");
        const n = a.medias.length;
        const desc = String(a.description || "");

        carte.innerHTML = `
            ${a.premium ? '<span class="badge-premium">⭐ PREMIUM</span>' : ""}
            <div class="carrousel-container" id="car-${esc(a.id)}" onclick="clicImageAnnonce(event, ${id})">
                ${mediaHTML(a.medias[0], a.id)}
                <span class="photo-cat">${esc(libSousAnnonce(a, cleCategorie(a.categorie), true) || nomCategorie(a.categorie))}</span>
                ${n > 1 ? `<button class="nav-arrow left" onclick="event.stopPropagation();changerMedia(${id},-1)">‹</button><button class="nav-arrow right" onclick="event.stopPropagation();changerMedia(${id},1)">›</button>` : ""}
            </div>
            <div class="annonce-body">
                ${badgeStatut(a)}
                <h3 data-aid="${esc(a.id)}" data-trad="titre">${esc(a.titre)}</h3>
                <div class="annonce-meta"><span>📍 ${esc(a.ville)}</span><span>👁️ ${a.vues} ${t("vues")}</span></div>
                <p style="font-size:14px;color:#475569;margin-bottom:15px;" data-aid="${esc(a.id)}" data-trad="extrait"${desc.length > 100 ? ' data-suffix="..."' : ""}>${esc(desc.substring(0, 100))}${desc.length > 100 ? "..." : ""}</p>
                <div class="annonce-actions">
                    <button type="button" class="lien-voir-plus" onclick="voirDetailAnnonce(${id})">${t("voir_plus")}</button>
                    ${estAdmin ? `<button class="btn" style="background:#f59e0b;" onclick="togglePremium(${id})" title="Premium">${a.premium ? "⭐" : "☆"}</button>` : ""}
                    ${estAutoriseAModifier(a) ? `<button class="btn btn-secondary" onclick="modifierAnnonce(${id})">✏️</button><button class="btn" style="background:#ef4444;" onclick="supprimerAnnonce(${id})">🗑️</button>` : ""}
                </div>
            </div>`;
        return carte;
}

/* Une rangée titrée : les cartes défilent horizontalement, au doigt */
function sectionRail(titre, liste, classe) {
    const s = document.createElement("section");
    s.className = "rail-section" + (classe ? " " + classe : "");
    s.innerHTML = `<h3 class="rail-titre"><span>${esc(titre)}</span><span class="rail-n">${liste.length}</span></h3><div class="rail"></div>`;
    const r = s.querySelector(".rail");
    liste.forEach(a => r.appendChild(carteAnnonce(a)));
    return s;
}

function afficherAnnonces() {
    const c = $("grille-annonces");
    c.innerHTML = "";
    majNav();
    majFleches();
    majFiltreActif();

    const triees = rechercher(filtrerParCategorie(annonces)).sort(
        (a, b) => (b.premium ? 1 : 0) - (a.premium ? 1 : 0) || (b.date || 0) - (a.date || 0)
    );

    if (!triees.length) {
        let titre, sous = "", bouton = "";
        if (termeRecherche.trim() && annonces.length) titre = t("aucun_resultat").replace("{q}", () => esc(termeRecherche.trim()));
        else if (modeFavoris) { titre = t("fav_vide_titre"); sous = t("fav_vide_sous"); }
        else if (!annonces.length) {
            titre = t("vide_titre"); sous = t("vide_sous");
            bouton = `<button type="button" class="vide-btn" onclick="ouvrirDepot()">${t("vide_btn")}</button>`;
        } else titre = t("aucune_categorie");
        c.innerHTML = `<div class="vide-carte">${BOITE_SVG}<h3>${titre}</h3>${sous ? `<p>${sous}</p>` : ""}${bouton}</div>`;
        return;
    }

    const prem = triees.filter(a => a.premium), reste = triees.filter(a => !a.premium);
    if (prem.length) c.appendChild(sectionRail("⭐ " + t("rail_prem"), prem, "rail-premium"));
    RAILS.forEach(([cle, k]) => {
        const l = reste.filter(a => cleCategorie(a.categorie) === cle);
        if (l.length) c.appendChild(sectionRail(t(k), l));
    });
    appliquerTraductions(c);
}

/* Clic sur la photo d'une annonce = ouvre ses détails (les flèches et les vidéos gardent leur rôle) */
function clicImageAnnonce(e, id) {
    if (e.target.closest("video, .nav-arrow")) return;
    voirDetailAnnonce(id);
}

function changerMedia(id, dir) {
    const a = trouver(id);
    if (!a || a.medias.length < 2) return;
    const i = ((indexCarrousel[id] || 0) + dir + a.medias.length) % a.medias.length;
    indexCarrousel[id] = i;
    const old = $("media-" + id), tmp = document.createElement("div");
    if (!old) return;
    tmp.innerHTML = mediaHTML(a.medias[i], id);
    old.replaceWith(tmp.firstElementChild);
}

/* Analyse la localisation saisie : lien Maps/Waze, coordonnées ou adresse libre.
   Retourne le texte à afficher + les boutons (nom, lien). Seuls les liens http(s) sont acceptés. */
function infosLocalisation(a) {
    const loc = String(a.localisation || "").trim();
    const ville = String(a.ville || "");
    const gmaps = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
    const waze = q => "https://waze.com/ul?q=" + encodeURIComponent(q) + "&navigate=yes";

    // Rien saisi : on propose la ville sur Google Maps
    if (!loc) return { texte: ville + ", " + t("maroc"), liens: [["🗺️ Google Maps", gmaps(ville + ", Maroc")]] };

    // Coordonnées GPS (ex : 35.1681, -2.9335)
    const coord = loc.match(/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (coord) {
        const ll = coord[1] + "," + coord[2];
        return { texte: ville + " (" + ll + ")", liens: [
            ["🗺️ Google Maps", gmaps(ll)],
            ["🚗 Waze", "https://waze.com/ul?ll=" + encodeURIComponent(ll) + "&navigate=yes"]
        ] };
    }

    // Lien (avec ou sans « https:// » au début)
    let lien = loc;
    if (/^(www\.|maps\.app\.goo\.gl|goo\.gl\/maps|waze\.com|(?:[a-z]+\.)?google\.[a-z.]+\/maps)/i.test(lien)) lien = "https://" + lien;
    try {
        const u = new URL(lien);
        if (u.protocol === "https:" || u.protocol === "http:") {
            const h = u.hostname.toLowerCase();
            const nom = h.includes("waze") ? "🚗 " + t("loc_waze")
                : (h.includes("google") || h.includes("goo.gl")) ? "🗺️ " + t("loc_gmaps")
                : "🔗 " + t("loc_autre");
            return { texte: ville + ", " + t("maroc"), liens: [[nom, u.href]] };
        }
    } catch (e) { /* pas un lien : on le traite comme une adresse */ }

    // Adresse écrite librement
    const q = loc + ", " + ville + ", Maroc";
    return { texte: loc, liens: [["🗺️ Google Maps", gmaps(q)], ["🚗 Waze", waze(q)]] };
}

function lienTel(tel) {
    let n = String(tel).replace(/[^\d+]/g, "");
    if (n.startsWith("+")) n = n.slice(1);
    else if (n.startsWith("00")) n = n.slice(2);
    else if (n.startsWith("0")) n = "212" + n.slice(1);
    return n;
}

/* ----- Compteur de vues : +1 à CHAQUE clic sur une annonce (photo ou « Voir plus »).
   Seul un double-clic accidentel (moins de 2 secondes sur la même annonce) n'est compté qu'une fois. ----- */
let derniereVue = { id: null, t: 0 };

function compterVue(a) {
    const maintenant = Date.now();
    if (derniereVue.id === String(a.id) && maintenant - derniereVue.t < 2000) return;
    derniereVue = { id: String(a.id), t: maintenant };
    a.vues = (Number(a.vues) || 0) + 1;
    try { if (typeof window.enregistrerVueDistante === "function") window.enregistrerVueDistante(a); } catch (e) { console.error(e); }
}

/* Affiche le nombre de vues mis à jour (appelé aussi par supabase-data.js une fois la base mise à jour) */
function rafraichirVuesAffichees(a) {
    const s = $("det-vues");
    if (s && detailCourant && detailCourant.type === "a" && String(detailCourant.id) === String(a.id)) s.textContent = a.vues;
}

/* ----- Page de détail plein écran (annonce ou flash) : l'en-tête du site reste, retour à gauche, croix à droite ----- */
let detailOuvert = false, detailCourant = null;

function ouvrirPageDetail(html, titreBarre, cle, relance) {
    $("contenu-page-detail").innerHTML = html;
    $("detail-titre-barre").textContent = titreBarre;
    $("page-detail").hidden = false;
    document.body.classList.add("mode-detail");
    if (!detailOuvert) {
        try { history.pushState({ detail: true }, "", location.pathname + location.search + "#" + cle); } catch (e) {}
    }
    detailOuvert = true;
    if (!relance) window.scrollTo(0, 0);
}

function fermerPageDetail(viaPopstate) {
    if (!detailOuvert) return;
    detailOuvert = false;
    detailCourant = null;
    $("page-detail").hidden = true;
    document.body.classList.remove("mode-detail");
    $("contenu-page-detail").innerHTML = "";
    if (!viaPopstate && history.state && history.state.detail) history.back();
    afficherFlashs();       // la bande était cachée : on la remesure
    afficherAnnonces();     // met à jour les compteurs de vues dans la liste
}

function rendreDetail() {
    if (!detailOuvert || !detailCourant) return;
    if (detailCourant.type === "a") { const a = trouver(detailCourant.id); if (a) afficherDetailAnnonce(a, true); }
    else { const f = flashs.find(x => String(x.id) === String(detailCourant.id)); if (f) afficherDetailFlash(f, true); }
}

function brancherPageDetail() {
    $("detail-retour").addEventListener("click", retourAccueil);
    $("detail-fermer").addEventListener("click", retourAccueil);
    window.addEventListener("popstate", () => { if (detailOuvert) fermerPageDetail(true); });   // bouton « retour » du téléphone / navigateur
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && detailOuvert && !document.querySelector("dialog[open]")) retourAccueil();
    });
}

/* Galerie : autant de photos/vidéos que l'annonce en contient */
function galerieHTML(medias, codeClic) {
    if (!medias.length) return "";
    return `<h4 class="detail-sous-titre">${esc(t("lbl_galerie"))} <small>${esc(t("galerie_astuce"))}</small></h4>
        <div class="detail-galerie">${medias.map((m, i) => m.type === "video"
            ? `<video src="${esc(m.url)}" controls preload="metadata"></video>`
            : `<span class="photo-wm"><img src="${esc(m.url)}" alt="Photo ${i + 1}" title="${esc(t("cliquer_agrandir"))}" class="galerie-img" loading="lazy" onclick="${codeClic(i)}"></span>`).join("")}</div>`;
}

function voirDetailAnnonce(id) {
    const a = trouver(id);
    if (!a) return;
    compterVue(a);
    afficherDetailAnnonce(a, false);
}

function afficherDetailAnnonce(a, relance) {
    detailCourant = { type: "a", id: a.id };
    const ref = `'${esc(a.id)}'`;
    const loc = infosLocalisation(a);
    const catCle = cleCategorie(a.categorie);
    const contact = a.telephone ? `
        <div class="detail-contact">
            <p><strong>${t("lbl_contact")} :</strong> ${esc(a.telephone)}</p>
            <a class="btn btn-tel" href="tel:+${lienTel(a.telephone)}">📞 ${t("btn_appeler")}</a>
            <a class="btn btn-wa" href="https://wa.me/${lienTel(a.telephone)}" target="_blank" rel="noopener">💬 WhatsApp</a>
        </div>` : "";

    const html = `<article class="detail-article">
        <h2><span data-aid="${esc(a.id)}" data-trad="titre">${esc(a.titre)}</span> ${a.premium ? "⭐" : ""}</h2>
        ${badgeStatut(a)}
        <p class="detail-prix">${esc(formatPrix(a.prix))}</p>
        <p class="detail-meta"><span><strong>${t("lbl_categorie")} :</strong> ${esc(nomCategorie(a.categorie))}${libSousAnnonce(a, catCle) ? " › " + esc(libSousAnnonce(a, catCle)) : ""}</span>
            <span><strong>${t("ville_det")} :</strong> ${esc(a.ville)}</span>
            <span><strong>👁️ ${t("lbl_vues")} :</strong> <span id="det-vues">${Number(a.vues) || 0}</span></span></p>
        ${galerieHTML(a.medias, i => `ouvrirZoom('${esc(a.id)}', ${i})`)}
        <hr style="margin:18px 0;">
        <p id="det-desc" class="detail-desc" style="white-space:pre-wrap;" data-aid="${esc(a.id)}" data-trad="desc">${esc(a.description)}</p>
        <p id="det-note-trad" class="note-trad" hidden></p>
        <p class="detail-localisation" style="margin-top:14px;"><strong>📍 ${t("lbl_localisation")} :</strong> ${esc(loc.texte)}</p>
        <div class="loc-liens">${loc.liens.map(([nom, url]) => `<a class="btn btn-loc" href="${esc(url)}" target="_blank" rel="noopener">${esc(nom)}</a>`).join("")}</div>
        ${contact}
        ${estAutoriseAModifier(a) ? `<div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;display:flex;gap:8px;"><button class="btn btn-secondary" onclick="modifierAnnonce(${ref})">✏️ ${t("modifier")}</button><button class="btn" style="background:#ef4444;" onclick="supprimerAnnonce(${ref})">🗑️ ${t("supprimer")}</button></div>` : ""}
    </article>`;

    ouvrirPageDetail(html, t("det_annonce"), "annonce-" + a.id, relance);
    appliquerTraductions($("contenu-page-detail"));
}

/* ---------- Agrandissement des photos & retour accueil ---------- */
let zoomListe = [], zoomIndex = 0;

function afficherZoom() {
    const m = zoomListe[zoomIndex];
    if (!m) return;
    $("zoom-contenu").innerHTML = m.type === "video"
        ? `<video src="${esc(m.url)}" controls autoplay></video>`
        : `<span class="photo-wm photo-wm-zoom"><img src="${esc(m.url)}" alt=""></span>`;
    const plusieurs = zoomListe.length > 1;
    document.querySelectorAll("#modal-zoom .zoom-nav").forEach(b => b.style.display = plusieurs ? "block" : "none");
    $("zoom-compteur").textContent = plusieurs ? `${zoomIndex + 1} / ${zoomListe.length}` : "";
}

function ouvrirZoomListe(liste, i) {
    if (!liste || !liste[i]) return;
    zoomListe = liste;
    zoomIndex = i;
    afficherZoom();
    $("modal-zoom").showModal();
}

function ouvrirZoom(id, i) { const a = trouver(id); if (a) ouvrirZoomListe(a.medias, i); }
function ouvrirZoomFlash(id, i) { const f = flashs.find(x => String(x.id) === String(id)); if (f) ouvrirZoomListe(flashTousMedias(f), i); }

function changerZoom(dir) {
    if (zoomListe.length < 2) return;
    zoomIndex = (zoomIndex + dir + zoomListe.length) % zoomListe.length;
    afficherZoom();
}

function fermerZoom() { $("modal-zoom").close(); }

function brancherZoom() {
    const z = $("modal-zoom");
    if (!z) return;
    z.addEventListener("click", e => { if (e.target === z) fermerZoom(); });          // clic à côté de la photo = fermer
    z.addEventListener("close", () => { $("zoom-contenu").innerHTML = ""; });          // arrête une vidéo éventuelle
    z.addEventListener("keydown", e => {
        if (e.key === "ArrowRight") changerZoom(1);
        else if (e.key === "ArrowLeft") changerZoom(-1);
    });
}

/* Icône « actualiser » : petit tour d'animation puis rechargement de la page */
function brancherActualiser() {
    const b = $("btn-actualiser");
    if (!b) return;
    b.addEventListener("click", () => {
        b.classList.add("tourne");
        setTimeout(() => {
            if (location.search) location.replace(location.pathname);   // repart de l'accueil propre
            else location.reload();
        }, 450);
    });
}

function retourAccueil() {
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    if (detailOuvert) { fermerPageDetail(); return; }
    if (location.search) history.replaceState(null, "", location.pathname);
    window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- Dépôt d'annonce en 2 étapes ---------- */
const mediasDepot = fichiersUploades;   // fichiers de l'étape 2
const dessinerDepot = brancherZone("dep-drop", "dep-fichiers", "dep-apercu", mediasDepot, 7);   // 7 photos maximum

/* Liste des sous-catégories du formulaire selon la catégorie choisie */
function majSousCatDepot() {
    const cat = $("dep-categorie"), grp = $("grp-souscat"), sel = $("dep-souscat");
    if (!cat || !grp || !sel) return;
    const cle = cat.value ? cleCategorie(cat.value) : null;
    const subs = cle && cle !== "autres" ? SOUS_CATS[cle] : null;
    const avant = sel.value;
    grp.hidden = !subs;
    sel.innerHTML = subs ? `<option value="">${esc(t("sous_aucune"))}</option>` + optionsSousCat(cle) : "";
    if (subs && avant) sel.value = avant;
    majSousCatMulti();
}

/* Cases à cocher : plusieurs sous-catégories + « Autres » (texte libre) */
function majSousCatMulti() {
    const cat = $("dep-categorie"), z = $("dep-souscat-multi");
    if (!cat || !z) return;
    const cle = cat.value ? cleCategorie(cat.value) : null, g = GROUPES.find(x => x.cle === cle);
    if (!g) { SOUS_FORM.cochees.clear(); SOUS_FORM.autreOn = false; SOUS_FORM.autreTxt = ""; z.innerHTML = ""; return; }
    const valides = new Set(g.sections.flatMap(s => s.subs));
    [...SOUS_FORM.cochees].forEach(x => { if (!valides.has(x)) SOUS_FORM.cochees.delete(x); });
    const caseHTML = n => `<label class="dep-opt"><input type="checkbox" data-sc="${esc(n)}"${SOUS_FORM.cochees.has(n) ? " checked" : ""}><span>${esc(SC[n][idxLangue()])}</span></label>`;
    z.innerHTML = g.sections.map(sec =>
        (sec.titre ? `<p class="souscat-sec">${sec.icone || ""} ${esc(sec.titre[langueActuelle] || sec.titre.fr)}</p>` : "") + sec.subs.map(caseHTML).join("")).join("") +
        `<label class="dep-opt dep-opt-autre"><input type="checkbox" data-sc-autre${SOUS_FORM.autreOn ? " checked" : ""}><span>${esc(t("sous_autres"))}</span></label>` +
        `<input type="text" id="dep-souscat-autre" class="souscat-autre-champ" maxlength="60" placeholder="${esc(t("sous_autres_ph"))}" value="${esc(SOUS_FORM.autreTxt)}"${SOUS_FORM.autreOn ? "" : " hidden"}>`;
    syncSousSelect();
}
/* La première sous-catégorie cochée devient la principale (select caché) ; les champs dynamiques se mettent à jour */
function syncSousSelect() {
    const sel = $("dep-souscat"), z = $("dep-souscat-multi");
    if (!sel || !z) return;
    const ordre = [...z.querySelectorAll("[data-sc]")].map(x => x.dataset.sc);
    const premiere = ordre.find(n => SOUS_FORM.cochees.has(n)) || "";
    if (sel.value !== premiere) { sel.value = premiere; sel.dispatchEvent(new Event("change")); }
}
(function () {
    const z = document.getElementById("dep-souscat-multi"); if (!z) return;
    z.addEventListener("change", e => {
        const c = e.target.closest("[data-sc]"), a = e.target.closest("[data-sc-autre]");
        if (c) { if (c.checked) SOUS_FORM.cochees.add(c.dataset.sc); else SOUS_FORM.cochees.delete(c.dataset.sc); syncSousSelect(); }
        if (a) {
            SOUS_FORM.autreOn = a.checked;
            const champ = $("dep-souscat-autre"); champ.hidden = !a.checked;
            if (a.checked) champ.focus();
        }
    });
    z.addEventListener("input", e => { if (e.target.id === "dep-souscat-autre") SOUS_FORM.autreTxt = e.target.value; });
})();

function brancherSousCatDepot() {
    $("dep-categorie").addEventListener("change", majSousCatDepot);
}

/* Localisation : bouton « Ma position », ouverture de Google Maps, et extraction automatique du lien dans un texte partagé */
function extraireLienLocalisation(txt) {
    txt = String(txt || "").trim();
    const m = txt.match(/https?:\/\/[^\s]+/i) || txt.match(/\b(?:maps\.app\.goo\.gl|goo\.gl\/maps|waze\.com|(?:www\.)?google\.[a-z.]+\/maps)[^\s]*/i);
    return m ? m[0].replace(/[),.;]+$/, "") : txt;
}

function brancherOutilsLocalisation() {
    const champ = $("dep-localisation"), btn = $("dep-loc-gps"), msg = $("dep-loc-msg");
    if (!champ || !btn || !msg) return;
    btn.addEventListener("click", () => {
        if (!navigator.geolocation) { msg.textContent = t("loc_gps_non"); return; }
        msg.textContent = t("loc_gps_attente");
        btn.disabled = true;
        navigator.geolocation.getCurrentPosition(pos => {
            champ.value = pos.coords.latitude.toFixed(6) + ", " + pos.coords.longitude.toFixed(6);
            msg.textContent = t("loc_gps_ok");
            btn.disabled = false;
        }, () => {
            msg.textContent = t("loc_gps_err");
            btn.disabled = false;
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
    const nettoyer = () => {
        const v = extraireLienLocalisation(champ.value);
        if (v !== champ.value) { champ.value = v; msg.textContent = t("loc_lien_extrait"); }
    };
    champ.addEventListener("change", nettoyer);
    champ.addEventListener("paste", () => setTimeout(nettoyer, 0));
}

function afficherEtape(n) {
    $("dep-etape1").hidden = n !== 1;
    $("dep-etape2").hidden = n !== 2;
    $("dep-indic").textContent = n + " / 2";
}

function ouvrirDepot() {
    remplirVilles($("dep-ville"), "Nador");
    $("dep-info-compte").innerHTML = utilisateurConnecte
        ? `Connecté en tant que <b>${esc(utilisateurConnecte.nom)}</b> : vous pourrez modifier ou supprimer cette annonce.`
        : `Aucun compte n'est nécessaire pour publier. Connectez-vous seulement si vous voulez pouvoir modifier ou supprimer votre annonce plus tard.`;
    majSousCatDepot();
    $("dep-loc-msg").textContent = "";
    afficherEtape(1);
    $("modal-deposer").showModal();
}

function etape1Valide() {
    const champs = ["dep-titre", "dep-categorie", "dep-ville", "dep-description", "dep-telephone", "dep-prix"].map($);
    for (const el of champs) {
        el.classList.remove("invalide");
        if (!el.checkValidity() || (el.required && !el.value.trim())) {
            el.classList.add("invalide");
            el.reportValidity();
            el.focus();
            return false;
        }
    }
    return true;
}

$("dep-suivant").addEventListener("click", () => { if (etape1Valide()) afficherEtape(2); });
$("dep-retour").addEventListener("click", () => afficherEtape(1));

/* ---------- Infos pratiques (catégorie « Infos pratiques ») ----------
   Automatiques : horaires de prière (Aladhan, méthode Maroc) et météo (Open-Meteo), sans clé ni compte.
   Saisies par l'admin : trains et pharmacies de garde (aucun service gratuit officiel n'existe pour ces deux-là). */
let infosPratiques = lire("infosPratiques", null) || { trains: { texte: "", majLe: 0 }, pharmacies: { texte: "", majLe: 0 } };
let minuteurInfos = null;
const pad2 = n => String(n).padStart(2, "0");
const localeLangue = () => ({ fr: "fr-FR", en: "en-GB", ar: "ar-MA", es: "es-ES" }[langueActuelle] || "fr-FR");
const PRIERES = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
const hm = x => { const [h, m] = String(x).split(":"); return (+h) * 60 + (+m); };

const NUMEROS = [["👮", "num_police", "19"], ["🛡️", "num_gendarmerie", "177"], ["🚒", "num_pompiers", "15"], ["🚑", "num_samu", "141"]];
const LIENS_INFOS = {
    trains: [["🚆 ONCF", "https://www.oncf-voyages.ma"]],
    pharmacies: [["💊 med.ma", "https://www.med.ma/pharmacie/garde-24-24/nador"], ["💊 annuaire-gratuit.ma", "https://www.annuaire-gratuit.ma/pharmacie-garde-nador.html"]]
};

/* ---------- Sites officiels marocains (saisie manuelle) ----------
   Pour ajouter un site : copiez une ligne  ["Nom", "https://adresse", "description FR", "description EN", "description AR"]
   dans le bon groupe (ou créez un nouveau groupe : ["icône", "FR", "EN", "AR", [ ...sites... ]]). */
const SITES_MAROC = [
    ["🏛️", "Administration et papiers", "Administration & documents", "الإدارة والوثائق", [
        ["Service-public.ma", "https://www.service-public.ma", "Portail national des démarches administratives", "National portal for administrative procedures", "البوابة الوطنية للمساطر والخدمات الإدارية"],
        ["Idarati", "https://www.idarati.ma", "Démarches et services en ligne de l'administration", "Online administrative services", "المساطر والخدمات الإدارية عبر الإنترنت"],
        ["CNIE", "https://www.cnie.ma", "Carte nationale d'identité électronique : demande et rendez-vous", "National ID card: application and appointments", "البطاقة الوطنية للتعريف الإلكترونية: الطلب وأخذ الموعد"],
        ["Passeport", "https://www.passeport.ma", "Demande de passeport et prise de rendez-vous", "Passport application and appointments", "طلب جواز السفر وأخذ موعد"],
        ["Casier judiciaire", "https://www.casierjudiciaire.gov.ma", "Extrait de casier judiciaire en ligne", "Criminal record extract online", "مستخرج السجل العدلي عبر الإنترنت"],
        ["Watiqa", "https://www.watiqa.ma", "Actes d'état civil (naissance, mariage…)", "Civil status records (birth, marriage…)", "عقود الحالة المدنية (الولادة، الزواج…)"]
    ]],
    ["🚌", "Transport et voyage", "Transport & travel", "النقل والسفر", [
        ["ONCF", "https://www.oncf-voyages.ma", "Trains : horaires et réservation", "Trains: timetables and booking", "القطارات: المواعيد والحجز"],
        ["CTM", "https://www.ctm.ma", "Autocars : horaires et billets", "Coaches: timetables and tickets", "الحافلات: المواعيد والتذاكر"],
        ["Royal Air Maroc", "https://www.royalairmaroc.com", "Vols nationaux et internationaux", "Domestic and international flights", "رحلات جوية داخلية ودولية"],
        ["ONDA", "https://www.onda.ma", "Aéroports du Maroc (dont Nador – Al Aroui)", "Moroccan airports (incl. Nador – Al Aroui)", "مطارات المغرب (ومنها الناظور – العروي)"],
        ["ANP", "https://www.anp.org.ma", "Agence nationale des ports (Nador, Béni Ansar)", "National ports agency (Nador, Beni Ansar)", "الوكالة الوطنية للموانئ (الناظور، بني أنصار)"],
        ["NARSA", "https://www.narsa.ma", "Permis, carte grise, amendes routières", "Driving licence, vehicle registration, fines", "رخص السياقة والبطاقة الرمادية والمخالفات الطرقية"]
    ]],
    ["💰", "Impôts, douane et foncier", "Taxes, customs & land registry", "الضرائب والجمارك والعقار", [
        ["DGI (impôts)", "https://www.tax.gov.ma", "Déclarations, paiements et attestations fiscales", "Tax returns, payments and certificates", "التصريحات والأداءات والشهادات الضريبية"],
        ["Douane (ADII)", "https://www.douane.gov.ma", "Réglementation douanière, import/export, voyageurs", "Customs rules, import/export, travellers", "الأنظمة الجمركية والاستيراد والتصدير والمسافرون"],
        ["ANCFCC", "https://www.ancfcc.gov.ma", "Conservation foncière, titres fonciers, cadastre", "Land registry, titles, cadastre", "المحافظة العقارية والرسوم العقارية والمسح الطبوغرافي"]
    ]],
    ["⚖️", "Justice", "Justice", "العدالة", [
        ["Mahakim", "https://www.mahakim.ma", "Suivi des dossiers et affaires judiciaires", "Court case tracking", "تتبع الملفات والقضايا القضائية"],
        ["Ministère de la Justice", "https://www.justice.gov.ma", "Informations et services judiciaires", "Information and judicial services", "معلومات وخدمات قضائية"]
    ]],
    ["🏥", "Santé et protection sociale", "Health & social security", "الصحة والحماية الاجتماعية", [
        ["CNSS", "https://www.cnss.ma", "Sécurité sociale, AMO, allocations familiales", "Social security, AMO health cover, family allowances", "الضمان الاجتماعي والتأمين الإجباري عن المرض والتعويضات العائلية"],
        ["CNOPS", "https://www.cnops.org.ma", "Assurance maladie des fonctionnaires", "Health insurance for civil servants", "التأمين الصحي للموظفين"],
        ["Ministère de la Santé", "https://www.sante.gov.ma", "Hôpitaux, vaccination, informations de santé", "Hospitals, vaccination, health information", "المستشفيات والتلقيح والمعلومات الصحية"]
    ]],
    ["💼", "Emploi et formation", "Jobs & training", "الشغل والتكوين", [
        ["ANAPEC", "https://www.anapec.org", "Offres d'emploi et inscription demandeur d'emploi", "Job offers and job-seeker registration", "عروض العمل وتسجيل طالبي الشغل"],
        ["Emploi-public.ma", "https://www.emploi-public.ma", "Concours et recrutements dans la fonction publique", "Public-sector exams and recruitment", "المباريات والتوظيف في الوظيفة العمومية"],
        ["OFPPT", "https://www.ofppt.ma", "Formation professionnelle : inscriptions et filières", "Vocational training: enrolment and programmes", "التكوين المهني: التسجيل والشعب"],
        ["Université Mohammed Ier", "https://www.ump.ma", "Université de la région (Oujda, Nador)", "Regional university (Oujda, Nador)", "جامعة الجهة (وجدة، الناظور)"],
        ["Massar", "https://massar.men.gov.ma", "Espace parents et élèves (scolarité)", "Parents' and pupils' school portal", "فضاء الآباء والتلاميذ (الدراسة)"]
    ]],
    ["💡", "Eau, électricité, poste et télécom", "Utilities, post & telecom", "الماء والكهرباء والبريد والاتصالات", [
        ["ONEE", "https://www.onee.ma", "Électricité et eau potable : factures et services", "Electricity and water: bills and services", "الكهرباء والماء الصالح للشرب: الفواتير والخدمات"],
        ["Barid Al-Maghrib", "https://www.poste.ma", "Poste : suivi de colis, services financiers", "Post: parcel tracking, financial services", "البريد: تتبع الطرود والخدمات المالية"],
        ["Maroc Telecom", "https://www.iam.ma", "Téléphonie, internet et factures", "Phone, internet and bills", "الهاتف والإنترنت والفواتير"],
        ["Orange Maroc", "https://www.orange.ma", "Téléphonie, internet et factures", "Phone, internet and bills", "الهاتف والإنترنت والفواتير"],
        ["inwi", "https://www.inwi.ma", "Téléphonie, internet et factures", "Phone, internet and bills", "الهاتف والإنترنت والفواتير"]
    ]],
    ["🌍", "Marocains du monde", "Moroccans abroad", "مغاربة العالم", [
        ["Marocains du monde", "https://www.marocainsdumonde.gov.ma", "Services et informations pour les MRE", "Services and information for Moroccans abroad", "خدمات ومعلومات لمغاربة العالم"]
    ]]
];

function blocSites() {
    const l = idxBase();
    return SITES_MAROC.map(([ic, ...reste], i) => {
        const noms = reste.slice(0, 3), sites = reste[3];
        const lis = sites.map(s => `<li style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0"><a class="btn btn-loc" href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a><small>${esc(s[2 + l])}</small></li>`).join("");
        return `<details class="sites-groupe"${i === 0 ? " open" : ""} style="margin:6px 0"><summary style="cursor:pointer;font-weight:600">${ic} ${esc(noms[l])}</summary><ul style="list-style:none;padding:0;margin:4px 0 0">${lis}</ul></details>`;
    }).join("");
}

/* [codes météo, icône, français, anglais, arabe] */
const METEO = [
    [[0], "☀️", "Ciel dégagé", "Clear sky", "سماء صافية"],
    [[1], "🌤️", "Plutôt dégagé", "Mostly clear", "صافٍ غالبا"],
    [[2], "⛅", "Partiellement nuageux", "Partly cloudy", "غائم جزئيا"],
    [[3], "☁️", "Couvert", "Overcast", "غائم"],
    [[45, 48], "🌫️", "Brouillard", "Fog", "ضباب"],
    [[51, 53, 55, 56, 57], "🌦️", "Bruine", "Drizzle", "رذاذ"],
    [[61, 63, 65, 66, 67], "🌧️", "Pluie", "Rain", "مطر"],
    [[71, 73, 75, 77, 85, 86], "❄️", "Neige", "Snow", "ثلج"],
    [[80, 81, 82], "🌧️", "Averses", "Showers", "زخات مطر"],
    [[95, 96, 99], "⛈️", "Orage", "Thunderstorm", "عواصف رعدية"]
];
const infoMeteo = code => METEO.find(m => m[0].includes(Number(code))) || [[], "🌡️", "—", "—", "—"];

async function recupererJSON(url) {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), 10000);
    try {
        const r = await fetch(url, { signal: ctrl.signal });
        if (!r.ok) throw new Error("HTTP " + r.status);
        return await r.json();
    } finally { clearTimeout(minuteur); }
}

async function donneesPriere() {
    const d = new Date();
    const jour = `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()}`;
    const c = lire("cachePriere", null);
    if (c && c.jour === jour && c.timings) return c;
    try {
        const j = await recupererJSON(`https://api.aladhan.com/v1/timings/${jour}?latitude=${VILLE_INFO.lat}&longitude=${VILLE_INFO.lon}&method=21&timezonestring=Africa%2FCasablanca`);
        if (!j || j.code !== 200) throw new Error("réponse invalide");
        const tm = {};
        PRIERES.forEach(k => { tm[k] = String(j.data.timings[k]).slice(0, 5); });
        const o = { jour, timings: tm };
        try { localStorage.setItem("cachePriere", JSON.stringify(o)); } catch (e) {}
        return o;
    } catch (e) { return c && c.timings ? { ...c, ancien: true } : null; }
}

async function majPriere() {
    if (!document.querySelector("#info-priere .info-corps")) return;
    const o = await donneesPriere();
    const zone = document.querySelector("#info-priere .info-corps");
    if (!zone) return;
    if (!o) { zone.innerHTML = `<p class="info-alerte">${esc(t("info_erreur"))}</p>`; return; }
    const now = new Date();
    const min = now.getHours() * 60 + now.getMinutes();
    const prochain = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].find(k => hm(o.timings[k]) > min) || "Fajr";
    zone.innerHTML = `<ul class="priere-liste">${PRIERES.map(k => `<li class="${k === prochain ? "prochaine" : ""}"><span>${esc(t("p_" + k))}${k === prochain ? ` <em>(${esc(t("info_prochaine"))})</em>` : ""}</span><strong>${esc(o.timings[k])}</strong></li>`).join("")}</ul>` +
        `<p class="info-source">${esc(t("info_source_priere"))}</p>` + (o.ancien ? `<p class="info-alerte">${esc(t("info_hors_ligne"))}</p>` : "");
}

async function donneesMeteo() {
    const c = lire("cacheMeteo", null);
    if (c && c.cur && Date.now() - c.t < 30 * 60 * 1000) return c;
    try {
        const j = await recupererJSON(`https://api.open-meteo.com/v1/forecast?latitude=${VILLE_INFO.lat}&longitude=${VILLE_INFO.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Africa%2FCasablanca&forecast_days=4`);
        if (!j || !j.current || !j.daily) throw new Error("réponse invalide");
        const o = { t: Date.now(), cur: j.current, daily: j.daily };
        try { localStorage.setItem("cacheMeteo", JSON.stringify(o)); } catch (e) {}
        return o;
    } catch (e) { return c && c.cur ? { ...c, ancien: true } : null; }
}

async function majMeteo() {
    if (!document.querySelector("#info-meteo .info-corps")) return;
    const o = await donneesMeteo();
    const zone = document.querySelector("#info-meteo .info-corps");
    if (!zone) return;
    if (!o) { zone.innerHTML = `<p class="info-alerte">${esc(t("info_erreur"))}</p>`; return; }
    const m = infoMeteo(o.cur.weather_code);
    const jours = [1, 2, 3].filter(i => o.daily.time[i]).map(i => {
        const mj = infoMeteo(o.daily.weather_code[i]);
        const nom = new Date(o.daily.time[i] + "T12:00:00").toLocaleDateString(localeLangue(), { weekday: "short" });
        return `<li><span>${esc(nom)}</span><span title="${esc(mj[2 + idxBase()])}">${mj[1]}</span><strong>${Math.round(o.daily.temperature_2m_max[i])}° <small>/ ${Math.round(o.daily.temperature_2m_min[i])}°</small></strong></li>`;
    }).join("");
    zone.innerHTML = `<div class="meteo-actuelle"><span class="meteo-icone">${m[1]}</span><div><div class="meteo-temp">${Math.round(o.cur.temperature_2m)}°C</div><div>${esc(m[2 + idxBase()])}</div>` +
        `<small>${esc(t("info_humidite"))} : ${Math.round(o.cur.relative_humidity_2m)}% · ${esc(t("info_vent"))} : ${Math.round(o.cur.wind_speed_10m)} km/h</small></div></div>` +
        `<ul class="meteo-jours">${jours}</ul><p class="info-source">${esc(t("info_source_meteo"))}</p>` + (o.ancien ? `<p class="info-alerte">${esc(t("info_hors_ligne"))}</p>` : "");
}

function blocTexteInfo(cle) {
    const d = infosPratiques[cle] || { texte: "", majLe: 0 };
    const corps = d.texte
        ? `<div class="info-texte">${esc(d.texte)}</div><p class="info-source">${esc(t("info_maj"))} ${esc(new Date(d.majLe || Date.now()).toLocaleString(localeLangue()))}</p>`
        : `<p class="info-attente">${esc(t("info_aucune"))}</p>`;
    const liens = (LIENS_INFOS[cle] || []).map(([nom, url]) => `<a class="btn btn-loc" href="${esc(url)}" target="_blank" rel="noopener">${esc(nom)}</a>`).join("");
    return corps + `<div class="loc-liens">${liens}${estAdmin ? `<button type="button" class="btn btn-secondary" onclick="ouvrirModalInfos()">${esc(t("info_modifier"))}</button>` : ""}</div>`;
}

function blocNumeros() {
    return `<ul class="numeros-liste">${NUMEROS.map(([ic, k, n]) => `<li><span>${ic} ${esc(t(k))}</span><a class="btn btn-tel" href="tel:${n}">${n}</a></li>`).join("")}</ul>`;
}

function afficherInfosPratiques() {
    const zone = $("infos-pratiques");
    if (!zone) return;
    if (minuteurInfos) { clearInterval(minuteurInfos); minuteurInfos = null; }
    const actif = categorieActive === "infos pratiques";
    zone.hidden = !actif;
    if (!actif) { zone.innerHTML = ""; return; }
    const veut = nom => !sousCategorieActive || sousCategorieActive === nom;
    const attente = `<p class="info-attente">${esc(t("info_chargement"))}</p>`;
    const carte = (id, titre, corps) => `<div class="info-carte" id="${id}"><h3>${titre}</h3><div class="info-corps">${corps}</div></div>`;
    zone.innerHTML = `<div class="infos-entete"><h2 class="infos-titre">${esc(t("info_titre"))}</h2><button type="button" class="btn btn-secondary btn-actualiser-infos" onclick="actualiserInfos(true)">${esc(t("info_actualiser"))}</button></div><div class="infos-grille">` +
        (veut("Horaires de prière") ? carte("info-priere", "🕌 " + esc(t("info_priere")), attente) : "") +
        (veut("Météo") ? carte("info-meteo", "🌤️ " + esc(t("info_meteo")), attente) : "") +
        (veut("Trains") ? carte("info-trains", "🚆 " + esc(t("info_trains")), blocTexteInfo("trains")) : "") +
        (veut("Pharmacies de garde") ? carte("info-pharmacies", "💊 " + esc(t("info_pharmacies")), blocTexteInfo("pharmacies")) : "") +
        (veut("Numéros utiles") ? carte("info-numeros", "📞 " + esc(t("info_numeros")), blocNumeros()) : "") +
        (veut("Sites officiels") ? `<div class="info-carte" id="info-sites" style="grid-column:1/-1"><h3>🌐 ${esc(t("info_sites"))}</h3><div class="info-corps">${blocSites()}</div></div>` : "") + `</div>`;
    majPriere();
    majMeteo();
    let tic = 0;
    minuteurInfos = setInterval(() => {
        majPriere(); majMeteo();                       // l'heure de la « prochaine prière » et la météo se mettent à jour seules
        if (++tic % 5 === 0) actualiserInfos(false);   // toutes les 5 min : trains et pharmacies de garde rechargés depuis la base
    }, 60000);
}

/* Met à jour les cartes « Trains » et « Pharmacies de garde » sans redessiner toute la page */
function majTextesInfos() {
    [["trains", "info-trains"], ["pharmacies", "info-pharmacies"]].forEach(([cle, id]) => {
        const z = document.querySelector("#" + id + " .info-corps");
        if (z) z.innerHTML = blocTexteInfo(cle);
    });
}

/* Actualise les infos pratiques : relit la base (trains, pharmacies), et si force=true vide aussi les caches prière/météo */
let actualisationInfosEnCours = false;
async function actualiserInfos(force) {
    if (actualisationInfosEnCours || categorieActive !== "infos pratiques") return;
    actualisationInfosEnCours = true;
    const bouton = document.querySelector(".btn-actualiser-infos");
    if (bouton) { bouton.disabled = true; bouton.classList.add("en-cours"); }
    try {
        if (force) { try { localStorage.removeItem("cachePriere"); localStorage.removeItem("cacheMeteo"); } catch (e) {} }
        try { if (typeof sb !== "undefined" && sb) await chargerInfos(); } catch (e) { console.warn(e); }
        majTextesInfos();
        if (force) { await Promise.all([majPriere(), majMeteo()]); }
    } finally {
        actualisationInfosEnCours = false;
        const b = document.querySelector(".btn-actualiser-infos");
        if (b) { b.disabled = false; b.classList.remove("en-cours"); }
    }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && categorieActive === "infos pratiques") actualiserInfos(false); });

function sauvegarderInfos() {
    try { localStorage.setItem("infosPratiques", JSON.stringify(infosPratiques)); } catch (e) {}
    try { if (typeof window.sauvegarderInfosDistant === "function") window.sauvegarderInfosDistant(infosPratiques); } catch (e) { console.error(e); }
}

function ouvrirModalInfos() {
    if (!estAdmin) return;
    $("inf-trains").value = (infosPratiques.trains && infosPratiques.trains.texte) || "";
    $("inf-pharmacies").value = (infosPratiques.pharmacies && infosPratiques.pharmacies.texte) || "";
    $("modal-infos").showModal();
}

$("form-infos").addEventListener("submit", e => {
    e.preventDefault();
    if (!estAdmin) return;
    const maj = (cle, v) => {
        if (((infosPratiques[cle] || {}).texte || "") !== v) infosPratiques[cle] = { texte: v, majLe: Date.now() };
    };
    maj("trains", $("inf-trains").value.trim());
    maj("pharmacies", $("inf-pharmacies").value.trim());
    sauvegarderInfos();
    fermerModal("modal-infos");
    afficherInfosPratiques();
});

/* ---------- Démarrage ---------- */
document.addEventListener("DOMContentLoaded", () => {
    brancherCategories();
    brancherRecherche();
    brancherZoom();
    brancherActualiser();
    brancherPageDetail();
    brancherAccesAdmin();
    brancherOutilsLocalisation();
    brancherSousCatDepot();
    afficherStats();
    afficherFlashs();
    majUI();

    const langueSauvee = lire("langue", "fr");   // la langue choisie survit à l'actualisation de la page
    if (langueSauvee !== "fr" && traductions[langueSauvee]) changerLangue(langueSauvee);

    const p = new URLSearchParams(location.search);
    if (p.get("connexion")) ouvrirModalUser();
    if (p.get("depot")) ouvrirDepot();
    if (p.get("annonce")) voirDetailAnnonce(p.get("annonce"));
});

/* ==================================================================
   3. SÉCURITÉ NAVIGATEUR (filtre de contenu, anti-spam, anti force brute)
   ================================================================== */
/* ===== Nador-Service : couche de sécurité (à charger APRÈS script.js et AVANT supabase-data.js) =====
   1. Filtre de contenu : insultes, vulgarité, racisme, contenu sexuel, drogues, arnaques (FR / EN / AR / darija)
   2. Détection de code malveillant (HTML/script, SQL) dans les textes saisis
   3. Anti-spam : piège à robots (honeypot), délai minimal, limite de dépôts
   4. Anti force brute : verrouillage temporaire après trop d'échecs de connexion
   Pour ajouter un mot interdit : complétez MOTS_EXACTS (mot entier ou expression) ou MOTS_CONTENUS (fragment).
   IMPORTANT : ce contrôle côté navigateur est contournable ; le vrai blocage est assuré côté serveur par SECURITE_SUPABASE.sql. */
(function () {
    "use strict";

    const MOTS_EXACTS = ["pute", "putes", "salope", "salaud", "connard", "connasse", "encule", "enculee", "enculer", "nique", "niquer", "niquez", "ntm", "fdp", "merde", "couille", "pede", "enfoire", "trouduc", "ta gueule", "ferme ta gueule", "fils de pute", "sale arabe", "sale noir", "sale juif", "sale juive", "sale blanc", "sale negre", "sale race", "sous race", "sous homme", "negre", "bougnoule", "bicot", "youpin", "chinetoque", "mort aux arabes", "mort aux juifs", "mort aux noirs", "mort aux amazighs", "mort aux berberes", "mort aux chretiens", "mort aux musulmans", "mort aux blancs", "heil hitler", "sieg heil", "xxx", "escort", "escorte", "prostituee", "prostitue", "prostitution", "baise", "branler", "branlette", "suceuse", "sodomie", "fellation", "nude", "nudes", "sexcam", "onlyfans", "erotique", "plan cul", "massage erotique", "massage sexuel", "rencontre coquine", "sugar daddy", "viagra", "cialis", "levitra", "cocaine", "heroine", "ecstasy", "mdma", "captagon", "karkoubi", "chira", "hachich", "haschich", "faux billets", "faux dirhams", "faux papiers", "carte clonee", "pirater un compte", "pirater compte", "hacker compte", "hack compte", "hack facebook", "hack instagram", "hack whatsapp", "espionner whatsapp", "ddos", "shit", "shits", "bullshit", "bitch", "bitches", "bastard", "asshole", "dickhead", "pussy", "cunt", "whore", "slut", "faggot", "fag", "blowjob", "handjob", "white power", "death to arabs", "death to jews", "zebi", "zbi", "zeb", "zamel", "zaml", "kahlouch", "kahlush", "mnayk", "mnayak", "mnaik", "nik mok", "nik omak", "nik ommek", "wld lhram", "ould lhram", "قحبة", "شرموطة", "عاهرة", "زانية", "ابن الزانية", "ولد القحبة", "ولد الحرام", "ابن الحرام", "زامل", "زبي", "كس امك", "كسمك", "نيك امك", "منيوك", "منايك", "عرص", "ديوث", "كحلوش", "ابن الكلب", "الموت للعرب", "الموت لليهود", "الموت للأمازيغ", "الموت للسود", "سكس", "سكس مغربي", "دعارة", "عاهرات", "قحاب"];
    /* Fragments comparés AVANT suppression des lettres doublées (évite de confondre « nigger » avec « Niger ») */
    const MOTS_BRUTS = ["nigger", "nigga", "niggr"];
    const MOTS_CONTENUS = ["putain", "salope", "connard", "enculer", "fuck", "porno", "pornographie", "porn", "sexcam", "motherfucker", "qahba", "kahba", "gahba", "nikmok", "niqmok", "nikomak", "niqomak", "bougnoule", "merde"];

    /* ---------- Normalisation (accents, arabe, chiffres/symboles utilisés pour tricher : f*ck, p3te, 9a7ba…) ---------- */
    const remplacer = (v, de, vers) => v.replace(/[\s\S]/g, c => { const i = de.indexOf(c); return i < 0 ? c : vers[i]; });
    const LEET_DE = "013457@$!", LEET_VERS = "oieastasi";
    const DAR_DE = "973258", DAR_VERS = "qhaakg";

    function base(t) {
        let v = String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return v.replace(/[\u064B-\u065F\u0640]/g, "").replace(/[\u0623\u0625\u0622]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647");
    }
    const brut = v => " " + v.replace(/[^a-z\u0621-\u064A]+/g, " ").trim() + " ";
    function finir(v) {
        v = v.replace(/[^a-z\u0621-\u064A]+/g, " ").replace(/(.)\1+/g, "$1").trim();
        // « f u c k » ou « f.u.c.k » : on recolle les suites de lettres isolées
        const jetons = v.split(" "), sortie = [];
        for (let i = 0; i < jetons.length;) {
            if (jetons[i].length === 1) {
                let j = i; while (j < jetons.length && jetons[j].length === 1) j++;
                if (j - i >= 3) { sortie.push(jetons.slice(i, j).join("")); i = j; continue; }
            }
            sortie.push(jetons[i++]);
        }
        return " " + sortie.join(" ") + " ";
    }
    const normaliser = t => finir(base(t));
    const variantes = t => { const b = base(t); return [finir(b), finir(remplacer(b, LEET_DE, LEET_VERS)), finir(remplacer(b, DAR_DE, DAR_VERS))]; };

    const EXACTS = MOTS_EXACTS.map(m => normaliser(m).trim()).filter(Boolean);
    const CONTENUS = MOTS_CONTENUS.map(m => normaliser(m).trim()).filter(Boolean);

    function motInterdit(texte) {
        const b = base(texte);
        for (const s of [brut(b), brut(remplacer(b, LEET_DE, LEET_VERS))]) for (const m of MOTS_BRUTS) if (s.includes(m)) return m;
        for (const s of variantes(texte)) {
            for (const m of EXACTS) if (s.includes(" " + m + " ") || s.includes(" " + m + "s ")) return m;
            for (const m of CONTENUS) if (s.includes(m)) return m;
        }
        return null;
    }

    /* ---------- Code malveillant ---------- */
    const MOTIFS_CODE = [
        /<\s*\/?\s*(script|iframe|object|embed|svg|style|link|meta|form|img|video|audio|base)\b/i,
        /\bjavascript\s*:/i, /\bvbscript\s*:/i, /data\s*:\s*text\/html/i,
        /\bon[a-z]{3,}\s*=/i,
        /\bunion\s+(all\s+)?select\b/i, /\bdrop\s+(table|database)\b/i, /'\s*or\s*'?\d+'?\s*=\s*'?\d+/i, /;\s*(delete|insert|update)\s+/i,
        /\bdocument\s*\.\s*(cookie|write)\b/i, /\beval\s*\(/i
    ];
    const codeSuspect = t => MOTIFS_CODE.some(r => r.test(String(t || "")));

    /* ---------- Vérification d'un ensemble de champs ---------- */
    function verifierChamps(champs) {
        for (const [nom, valeur] of champs) {
            const v = String(valeur || "");
            if (codeSuspect(v)) { alert("« " + nom + " » contient du code ou des caractères non autorisés."); return false; }
            if ((v.match(/https?:\/\/|www\./gi) || []).length > 3) { alert("« " + nom + " » contient trop de liens."); return false; }
            if (/(.)\1{14,}/.test(v)) { alert("« " + nom + " » contient trop de caractères répétés."); return false; }
            const m = motInterdit(v);
            if (m) { alert("« " + nom + " » contient un terme interdit (« " + m + " »).\nLes insultes, propos vulgaires, racistes ou à caractère sexuel ne sont pas acceptés. Merci de reformuler."); return false; }
        }
        return true;
    }

    /* ---------- Limiteur (anti-spam / anti force brute), mémorisé dans ce navigateur ---------- */
    function limiteur(cle, max, fenetreMs) {
        const lire = () => { try { return (JSON.parse(localStorage.getItem(cle)) || []).filter(x => Date.now() - x < fenetreMs); } catch (e) { return []; } };
        const ecrire = l => { try { localStorage.setItem(cle, JSON.stringify(l)); } catch (e) {} };
        return {
            bloque: () => lire().length >= max,
            attenteMin: () => { const l = lire(); return l.length ? Math.max(1, Math.ceil((fenetreMs - (Date.now() - l[0])) / 60000)) : 0; },
            ajouter: () => { const l = lire(); l.push(Date.now()); ecrire(l); },
            vider: () => ecrire([]),
            dernier: () => { const l = lire(); return l.length ? l[l.length - 1] : 0; }
        };
    }
    const limAdmin = limiteur("sec_admin", 5, 10 * 60000);
    const limUser = limiteur("sec_user", 8, 10 * 60000);
    const limDepot = limiteur("sec_depots", 5, 60 * 60000);

    const g = id => document.getElementById(id);
    function bloquer(e) { e.preventDefault(); e.stopImmediatePropagation(); }
    function piegeRobot(form, id) {
        const h = document.createElement("input");
        h.type = "text"; h.id = id; h.name = "site_web"; h.tabIndex = -1; h.autocomplete = "off"; h.setAttribute("aria-hidden", "true");
        h.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;opacity:0;";
        form.appendChild(h); return h;
    }

    const brancherSecurite = () => {
        /* --- Connexion admin : verrouillage après 5 échecs --- */
        const fAdmin = g("form-admin-login");
        if (fAdmin) fAdmin.addEventListener("submit", e => {
            if (limAdmin.bloque()) { bloquer(e); alert("Trop de tentatives. Réessayez dans " + limAdmin.attenteMin() + " minute(s)."); }
        }, true);

        /* --- Connexion / inscription utilisateur --- */
        const fUser = g("form-user-auth");
        if (fUser) {
            const hp = piegeRobot(fUser, "hp-user");
            fUser.addEventListener("submit", e => {
                if (hp.value) return bloquer(e);
                if (limUser.bloque()) { bloquer(e); return alert("Trop de tentatives. Réessayez dans " + limUser.attenteMin() + " minute(s)."); }
                if (typeof modeInscription !== "undefined" && modeInscription && !etapeCode) {
                    const nom = g("u-nom").value.trim();
                    if (nom.length > 60 || !verifierChamps([["Nom", nom]])) return bloquer(e);
                    const mdp = g("u-mdp").value;
                    if (mdp.length < 8 || !/[a-zA-Z]/.test(mdp) || !/\d/.test(mdp)) { bloquer(e); alert("Mot de passe trop faible : 8 caractères minimum, avec au moins une lettre et un chiffre."); }
                }
            }, true);
        }

        /* --- Dépôt d'annonce --- */
        const fDepot = g("form-deposer");
        if (fDepot) {
            const hp = piegeRobot(fDepot, "hp-depot");
            const champs = () => [["Titre", g("dep-titre").value], ["Description", g("dep-description").value], ["Localisation", g("dep-localisation").value]];
            const prixOk = () => { const p = g("dep-prix").value; return !p || (Number(p) >= 0 && Number(p) <= 999999999); };

            const suivant = g("dep-suivant");
            if (suivant) suivant.addEventListener("click", e => {
                if (!verifierChamps(champs()) || !prixOk()) bloquer(e);
            }, true);

            fDepot.addEventListener("submit", e => {
                if (hp.value) return bloquer(e);
                if (!verifierChamps(champs())) return bloquer(e);
                if (!prixOk()) { bloquer(e); return alert("Prix invalide."); }
                const publication = g("dep-etape2") && !g("dep-etape2").hidden;
                if (!publication || annonceEnEdition !== null) return;
                if (Date.now() - ouvertLe < 5000) { bloquer(e); return alert("Veuillez patienter quelques secondes avant de publier."); }
                if (Date.now() - limDepot.dernier() < 20000) { bloquer(e); return alert("Veuillez patienter avant de publier une autre annonce."); }
                if (limDepot.bloque()) { bloquer(e); return alert("Limite atteinte : 5 annonces par heure. Réessayez dans " + limDepot.attenteMin() + " minute(s)."); }
                limDepot.ajouter();
            }, true);
        }
    };

    /* Heure d'ouverture du formulaire de dépôt (un robot remplit tout instantanément) */
    let ouvertLe = Date.now();
    if (typeof window.ouvrirDepot === "function") {
        const _ouvrir = window.ouvrirDepot;
        window.ouvrirDepot = function () { ouvertLe = Date.now(); return _ouvrir.apply(this, arguments); };
    }

    window.Securite = {
        motInterdit, verifierChamps, codeSuspect,
        admin: { echec: limAdmin.ajouter, succes: limAdmin.vider },
        user: { echec: limUser.ajouter, succes: limUser.vider }
    };
    /* Branché immédiatement : ces contrôles passent AVANT ceux de la couche Supabase (même élément, même ordre d'enregistrement) */
    brancherSecurite();
})();

/* ==================================================================
   4. DONNÉES ET COMPTES (Supabase)
   ================================================================== */
/* Couche Supabase pour Nador-Service : à charger APRÈS script.js */
const SEC = window.Securite || { admin: { echec() {}, succes() {} }, user: { echec() {}, succes() {} } };
const sb = supabase.createClient("https://lmcrljbcxjpwvbhoqtxw.supabase.co", "sb_publishable_NYhmeyCG7GPGZrJYsh0jFg_7V5YGrYE");

let catIds = {}, catNoms = {};
/* « telephone » est volontairement absent : il n'est lu que par obtenir_contact() (voir MIGRATION_NADOR.sql) */
const COLS_ANNONCE = "id,user_id,categorie_id,titre,description,ville,prix,localisation,sous_categorie,premium,vues,created_at,statut,quartier,region,secteur,attributs";
const erreur = (m, e) => { console.error(m, e); alert(m + (e && e.message ? "\n(" + e.message + ")" : "")); };

async function chargerCategories() {
    const { data } = await sb.from("categories").select("id,nom_fr");
    (data || []).forEach(c => { catIds[c.nom_fr] = c.id; catNoms[c.id] = c.nom_fr; });
}
async function chargerAnnonces() {
    const lire = cols => sb.from("annonces").select(cols + ", annonce_medias(url,type,ordre)").or(utilisateurConnecte ? "statut.eq.active,user_id.eq." + utilisateurConnecte.id : "statut.eq.active").order("created_at", { ascending: false });
    let { data, error } = await lire(COLS_ANNONCE);
    if (error) {   // migration SQL pas (entièrement) appliquée : on retente avec les colonnes de base
        console.warn("Lecture complète impossible, nouvel essai avec les colonnes de base :", error.message);
        ({ data, error } = await lire(COLS_ANNONCE.replace(/,quartier,region,secteur,attributs/, "")));
    }
    if (error) { console.error(error); return alert("Impossible de charger les annonces.\n(" + error.message + ")\nExécutez MIGRATION_NADOR.sql dans Supabase, ou voir l'aide donnée par Claude."); }
    annonces = data.map(a => ({
        id: a.id, user_id: a.user_id, titre: a.titre, categorie: catNoms[a.categorie_id] || "Autres",
        ville: a.ville, prix: a.prix, description: a.description, telephone: a.telephone || "",
        localisation: a.localisation || "", sousCategorie: a.sous_categorie || "", quartier: a.quartier || "", region: a.region || "", secteur: a.secteur || "", attributs: a.attributs || {}, premium: a.premium, statut: a.statut, vues: a.vues, date: Date.parse(a.created_at),
        medias: (a.annonce_medias || []).sort((x, y) => x.ordre - y.ordre).map(m => ({ type: m.type, url: m.url }))
    }));
    annonces.forEach(a => { a.categorie = nomGroupeAnnonce(a); });   // Artisans / Transport & logistique / Produits & matériels / Autres
}
async function chargerFlashs() {
    const { data, error } = await sb.from("flashs").select("*, flash_medias(url,type,ordre)")
        .eq("actif", true).order("created_at", { ascending: true });
    if (error) return console.error(error);
    flashs = data.map(f => ({ id: f.id, titre: f.titre, type: "texte", contenu: f.texte || "", priorite: Number(f.priorite) || 1,
        medias: (f.flash_medias || []).sort((x, y) => x.ordre - y.ordre).map(m => ({ type: m.type, url: m.url })) }));
}
async function chargerInfos() {
    const { data, error } = await sb.from("infos_pratiques").select("cle,texte,maj_le");
    if (error) return console.warn("Table infos_pratiques indisponible (non créée ?) :", error.message);
    (data || []).forEach(r => { infosPratiques[r.cle] = { texte: r.texte || "", majLe: Date.parse(r.maj_le) || 0 }; });
}
window.sauvegarderInfosDistant = async function (o) {
    const lignes = Object.keys(o).map(cle => ({ cle, texte: o[cle].texte || "", maj_le: new Date(o[cle].majLe || Date.now()).toISOString() }));
    const { error } = await sb.from("infos_pratiques").upsert(lignes);
    if (error) erreur("Enregistrement des infos pratiques impossible (la table infos_pratiques existe-t-elle ?).", error);
};

async function chargerVisites() {
    let n;
    if (!sessionStorage.getItem("visiteSb")) { n = (await sb.rpc("incrementer_visiteurs")).data; sessionStorage.setItem("visiteSb", "1"); }
    else n = ((await sb.from("stats").select("valeur").eq("cle", "visiteurs").single()).data || {}).valeur;
    if (n != null) { nbVisites = Number(n); afficherStats(); }
}

/* Envoi d'une photo/vidéo dans Storage (les données data: deviennent une URL publique) */
async function envoyerMedia(m, dossier) {
    if (!/^(data|blob):/.test(String(m.url))) return m.url;
    const blob = await (await fetch(m.url)).blob();
    const ext = (blob.type.split("/")[1] || "bin").split(";")[0];
    const chemin = `${dossier}/${crypto.randomUUID()}.${ext}`;
    const { error } = await sb.storage.from("medias").upload(chemin, blob, { contentType: blob.type });
    if (error) throw error;
    return sb.storage.from("medias").getPublicUrl(chemin).data.publicUrl;
}

/* ---------- Comptes ---------- */
async function appliquerSession(session) {
    if (!session) { estAdmin = false; utilisateurConnecte = null; return; }
    const { data: p } = await sb.from("profiles").select("nom_complet,is_admin").eq("id", session.user.id).maybeSingle();
    estAdmin = !!(p && p.is_admin);
    utilisateurConnecte = { id: session.user.id, email: session.user.email,
        nom: (p && p.nom_complet) || session.user.email.split("@")[0] };
}

$("form-admin-login").addEventListener("submit", async e => {
    e.stopImmediatePropagation(); e.preventDefault();
    const { data, error } = await sb.auth.signInWithPassword({ email: $("admin-email").value.trim(), password: $("admin-pass").value });
    if (error) { SEC.admin.echec(); return alert("Email ou mot de passe incorrect."); }
    await appliquerSession(data.session);
    if (!estAdmin) { SEC.admin.echec(); await sb.auth.signOut(); await appliquerSession(null); majUI(); return alert("Ce compte n'est pas administrateur."); }
    SEC.admin.succes(); $("admin-pass").value = ""; fermerModal("modal-admin"); await chargerAnnonces(); majUI();
}, true);

/* Identifiant : email, ou téléphone (format marocain 06…/07…/05… converti en +212…) */
function lireIdentifiant(v) {
    v = String(v || "").trim();
    if (v.includes("@")) { v = v.toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? { email: v } : null; }
    let d = v.replace(/[\s.\-()]/g, "");
    if (/^00\d{9,15}$/.test(d)) d = "+" + d.slice(2);
    else if (/^0[5-7]\d{8}$/.test(d)) d = "+212" + d.slice(1);
    else if (/^212\d{9}$/.test(d)) d = "+" + d;
    return /^\+\d{9,15}$/.test(d) ? { phone: d } : null;
}
async function terminerAuthUser(session) {
    SEC.user.succes();
    await appliquerSession(session);
    $("form-user-auth").reset(); reinitialiserEtapeCode(); fermerModal("modal-user"); await chargerAnnonces(); majUI();
}
async function validerCodeUser() {
    const code = $("u-code").value.trim();
    if (!new RegExp("^\\d{" + CODE_LONGUEUR + "}$").test(code)) return alert(`Saisissez le code à ${CODE_LONGUEUR} chiffres.`);
    const p = etapeCode;
    let res = await sb.auth.verifyOtp(p.email ? { email: p.email, token: code, type: "signup" } : { phone: p.phone, token: code, type: "sms" });
    if (res.error && p.email) res = await sb.auth.verifyOtp({ email: p.email, token: code, type: "email" });
    if (res.error || !res.data.session) { SEC.user.echec(); return alert("Code incorrect ou expiré."); }
    await terminerAuthUser(res.data.session);
}

$("form-user-auth").addEventListener("submit", async e => {
    e.stopImmediatePropagation(); e.preventDefault();
    if (etapeCode) return validerCodeUser();
    const id = lireIdentifiant($("u-email").value), password = $("u-mdp").value;
    if (!id) return alert("Saisissez un email ou un numéro de téléphone valide (ex. 06 12 34 56 78).");
    if (!password) return alert("Saisissez votre mot de passe.");
    if (modeInscription) {
        const res = await sb.auth.signUp({ ...id, password, options: { data: { nom_complet: $("u-nom").value.trim() }, ...(id.phone ? { channel: CANAL_CODE_TEL } : {}) } });
        if (res.error) return alert("Inscription impossible : " + res.error.message);
        if (!res.data.session) return passerEtapeCode(id);   // compte créé : le code de confirmation est requis
        console.warn("Supabase : la confirmation est désactivée, aucun code n'a été demandé. Activez « Confirm email / Confirm phone ».");
        return terminerAuthUser(res.data.session);
    }
    const res = await sb.auth.signInWithPassword({ ...id, password });
    if (res.error) { SEC.user.echec(); return alert("Identifiant ou mot de passe incorrect."); }
    await terminerAuthUser(res.data.session);
}, true);

async function deconnexion() {
    // « local » : la session est effacée sur cet appareil même si le serveur ne répond pas
    try { await sb.auth.signOut({ scope: "local" }); } catch (e) { console.warn("signOut", e); }
    try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    await appliquerSession(null);
    fermerPageDetail();
    await chargerAnnonces();
    majUI();
}
function estAutoriseAModifier(a) { return estAdmin || (utilisateurConnecte && a.user_id === utilisateurConnecte.id); }
async function modifierAnnonce(id) {
    const a = trouver(id);
    if (!a || !estAutoriseAModifier(a)) return;
    $("form-deposer").reset(); mediasDepot.length = 0; dessinerDepot();
    annonceEnEdition = a.id;
    ouvrirDepot();
    await new Promise(r => setTimeout(r, 40));   // laisse finir la réinitialisation du formulaire
    $("dep-titre").value = a.titre || "";
    const cat = $("dep-categorie");
    cat.value = a.categorie || "";
    cat.dispatchEvent(new Event("change"));
    if (a.sousCategorie) $("dep-souscat").value = a.sousCategorie;
    $("dep-souscat").dispatchEvent(new Event("change"));
    const at = a.attributs || {};
    SOUS_FORM.cochees = new Set(sousListe(a));
    SOUS_FORM.autreTxt = at.sous_autre ? String(at.sous_autre) : ""; SOUS_FORM.autreOn = !!SOUS_FORM.autreTxt;
    majSousCatMulti();
    Object.entries(at).forEach(([k, v]) => { const el = $("dyn-" + k); if (el) el.value = v; });
    optsCoches = new Set(Array.isArray(at.options) ? at.options : []);
    document.querySelectorAll("#dep-champs-dyn [data-opt]").forEach(x => { x.checked = optsCoches.has(x.dataset.opt); });
    remplirVilles($("dep-ville"), a.ville);
    $("dep-quartier").value = a.quartier || "";
    $("dep-prix").value = (a.prix || a.prix === 0) ? a.prix : "";
    $("dep-description").value = a.description || "";
    $("dep-localisation").value = a.localisation || "";
    let tel = a._tel || a.telephone || "";
    if (!tel) {
        try {
            const r = await sb.from("annonces").select("telephone").eq("id", a.id).maybeSingle();
            tel = (r.data && r.data.telephone) || "";
            if (!tel) { const rc = await sb.rpc("obtenir_contact", { p_id: a.id }); if (typeof rc.data === "string") tel = rc.data; }
        } catch (e) { console.warn("Téléphone non récupéré", e); }
    }
    $("dep-telephone").value = tel;
    a.medias.forEach(m => mediasDepot.push({ type: m.type, url: m.url }));
    dessinerDepot();
    $("modal-deposer").querySelector("h3").textContent = "✏️ " + tr4("Modifier l'annonce", "Edit listing", "تعديل الإعلان");
    $("dep-publier").textContent = tr4("Enregistrer", "Save", "حفظ");
    $("dep-info-compte").textContent = estAdmin && a.user_id !== (utilisateurConnecte && utilisateurConnecte.id)
        ? tr4("Mode administrateur : vous modifiez l'annonce d'un autre utilisateur.", "Admin mode: you are editing another user's listing.", "وضع المشرف: أنت تعدل إعلان مستخدم آخر.")
        : tr4("Vous modifiez votre annonce.", "You are editing your listing.", "أنت تعدل إعلانك.");
    afficherEtape(1);
}
/* À la fermeture de la fenêtre, on quitte le mode modification (le formulaire redevient vierge pour « Publier ») */
$("modal-deposer").addEventListener("close", () => {
    if (annonceEnEdition === null) return;
    annonceEnEdition = null;
    $("form-deposer").reset(); mediasDepot.length = 0; dessinerDepot();
    $("modal-deposer").querySelector("h3").textContent = t("deposer_titre");
    $("dep-publier").textContent = t("btn_publier");
});
async function enregistrerModification(id, ligne) {
    const a = trouver(id);
    const champs = { ...ligne };
    delete champs.user_id;   // le propriétaire de l'annonce ne change jamais
    champs.sous_categorie = $("dep-souscat").value || null;
    const r = await sb.from("annonces").update(champs).eq("id", id).select("id");
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error("Aucune ligne modifiée : la règle de sécurité (RLS) de la table « annonces » n'autorise pas cette modification.");
    const avant = (a ? a.medias : []).map(m => m.url).join("|"), apres = mediasDepot.map(m => m.url).join("|");
    if (avant !== apres) {
        const meds = [];
        for (const [i, m] of mediasDepot.entries()) meds.push({ annonce_id: id, type: m.type, url: await envoyerMedia(m, "annonces"), ordre: i });
        const d = await sb.from("annonce_medias").delete().eq("annonce_id", id);
        if (d.error) throw d.error;
        if (meds.length) { const ins = await sb.from("annonce_medias").insert(meds); if (ins.error) throw ins.error; }
    }
    fermerModal("modal-deposer");
    fermerPageDetail();
    await chargerAnnonces(); afficherAnnonces();
    await majModeration();
    const maj = trouver(id);
    alert(!estAdmin && maj && maj.statut !== "active" ? tv("modifiee") : "Annonce modifiée avec succès !");
}

/* ---------- Validation des annonces (voir VALIDATION_ANNONCES.sql) ---------- */
const tr4 = (fr, en, ar, es) => idxLangue() === 3 ? (es ?? esDe(fr) ?? en) : [fr, en, ar][idxLangue()];
const TEXTES_VALIDATION = {
    attente: ["⏳ En attente de validation", "⏳ Awaiting approval", "⏳ في انتظار الموافقة", "⏳ Pendiente de validación"],
    refusee: ["⛔ Annonce refusée : modifiez-la pour la soumettre à nouveau", "⛔ Listing rejected: edit it to submit it again", "⛔ تم رفض الإعلان: عدّله لإرساله من جديد", "⛔ Anuncio rechazado: modifícalo para enviarlo de nuevo"],
    envoyee: ["Merci ! Votre annonce a été envoyée. Elle sera visible après validation par l'administrateur.", "Thank you! Your listing has been sent. It will be visible once the administrator approves it.", "شكرا! تم إرسال إعلانك. سيظهر بعد موافقة المشرف.", "¡Gracias! Tu anuncio se ha enviado. Será visible cuando el administrador lo valide."],
    modifiee: ["Modifications enregistrées. L'annonce sera de nouveau visible après validation par l'administrateur.", "Changes saved. The listing will be visible again once the administrator approves it.", "تم حفظ التعديلات. سيظهر الإعلان من جديد بعد موافقة المشرف.", "Cambios guardados. El anuncio volverá a ser visible cuando el administrador lo valide."]
};
const tv = k => tr4(...TEXTES_VALIDATION[k]);
const badgeStatut = a => a.statut === "en_attente" ? `<p class="badge-statut">${tv("attente")}</p>`
    : a.statut === "refusee" ? `<p class="badge-statut refusee">${tv("refusee")}</p>` : "";

let aModerer = [];
async function majModeration() {
    if (estAdmin) {
        const { data, error } = await sb.rpc("annonces_en_attente");
        if (error) console.warn("Validation indisponible (VALIDATION_ANNONCES.sql exécuté ?) :", error.message);
        aModerer = error ? null : (data || []);
    } else aModerer = [];
    const n = aModerer ? aModerer.length : 0, suffixe = n ? ` (${n})` : "";
    $("btn-admin-panel").textContent = t("btn_admin") + suffixe;
    $("btn-moderation").textContent = "✅ Annonces à valider" + suffixe;
    if (!estAdmin) { $("liste-moderation").innerHTML = ""; if ($("modal-moderation").open) fermerModal("modal-moderation"); }
    else if ($("modal-moderation").open) afficherModeration();
}
function afficherModeration() {
    const c = $("liste-moderation");
    if (!aModerer) { c.innerHTML = "<p>Liste indisponible. Vérifiez que VALIDATION_ANNONCES.sql a été exécuté dans Supabase, puis votre connexion.</p>"; return; }
    if (!aModerer.length) { c.innerHTML = "<p>Aucune annonce en attente.</p>"; return; }
    c.innerHTML = aModerer.map(a => {
        const medias = (a.medias || []).map(m => m.type === "video"
            ? `<video src="${esc(m.url)}" controls preload="metadata"></video>`
            : `<a href="${esc(m.url)}" target="_blank" rel="noopener"><img src="${esc(m.url)}" alt="Photo de l'annonce" loading="lazy"></a>`).join("");
        const extra = Object.entries(a.attributs || {}).filter(([k]) => k !== "options").map(([k, v]) => `${k} : ${v}`);
        const options = Array.isArray((a.attributs || {}).options) ? a.attributs.options : [];
        const infos = [["Catégorie", [catNoms[a.categorie_id], a.sous_categorie].filter(Boolean).join(" › ")], ["Ville", [a.ville, a.quartier].filter(Boolean).join(", ")],
            ["Prix", formatPrix(a.prix)], ["Téléphone", a.telephone], ["Localisation", a.localisation], ["Détails", extra.concat(options).join(" · ")],
            ["Déposée le", a.created_at ? new Date(a.created_at).toLocaleString("fr-FR") : ""], ["Compte", a.auteur || (a.user_id ? "Compte sans nom" : "Visiteur sans compte")]];
        return `<article class="moderation-item" data-id="${esc(a.id)}">
            <h4 dir="auto">${esc(a.titre)}</h4>
            <ul>${infos.filter(x => x[1]).map(([n, v]) => `<li><strong>${n} :</strong> ${esc(v)}</li>`).join("")}</ul>
            <p class="moderation-desc" dir="auto">${esc(a.description)}</p>
            ${medias ? `<div class="moderation-medias">${medias}</div>` : ""}
            <div class="etape-actions">
                <button type="button" class="btn btn-valider" data-statut="active">✅ Valider</button>
                <button type="button" class="btn btn-refuser" data-statut="refusee">⛔ Refuser</button>
            </div>
        </article>`;
    }).join("");
}
async function ouvrirModeration() {
    if (!estAdmin) return;
    $("liste-moderation").innerHTML = "<p>Chargement…</p>";
    $("modal-moderation").showModal();
    await majModeration();
}
$("liste-moderation").addEventListener("click", async e => {
    const b = e.target.closest("button[data-statut]");
    if (!b || !estAdmin) return;
    const item = b.closest(".moderation-item"), a = aModerer.find(x => String(x.id) === item.dataset.id);
    if (!a) return;
    if (b.dataset.statut === "refusee" && !confirm("Refuser cette annonce ? Elle ne sera pas publiée.")) return;
    item.querySelectorAll("button").forEach(x => { x.disabled = true; });
    /* p_vu : la base refuse la décision si l'auteur a modifié l'annonce entre-temps */
    const { data, error } = await sb.rpc("moderer_annonce", { p_id: a.id, p_statut: b.dataset.statut, p_vu: a.empreinte });
    if (error) erreur("Action impossible.", error);
    else if (data === false) alert("Cette annonce a changé depuis son affichage. La liste est actualisée : relisez-la avant de décider.");
    await chargerAnnonces(); afficherAnnonces(); await majModeration();
});

/* ---------- Annonces ---------- */
async function supprimerAnnonce(id) {
    if (!confirm("Voulez-vous vraiment supprimer cette annonce ?")) return;
    const { error } = await sb.from("annonces").delete().eq("id", id);
    if (error) return erreur("Suppression impossible.", error);
    fermerPageDetail(); await chargerAnnonces(); afficherAnnonces();
};
async function togglePremium(id) {
    const a = trouver(id); if (!a) return;
    const { error } = await sb.rpc("basculer_premium", { p_id: id, p_val: !a.premium });
    if (error) return erreur("Action impossible.", error);
    await chargerAnnonces(); afficherAnnonces();
};
/* Compteur de vues : script.js appelle ce crochet à CHAQUE clic sur une annonce */
window.enregistrerVueDistante = async function (a) {
    const { data, error } = await sb.rpc("incrementer_vues", { p_id: a.id });
    if (error) { console.error("Compteur de vues : la fonction SQL incrementer_vues a échoué", error); return; }
    if (typeof data === "number") { a.vues = data; rafraichirVuesAffichees(a); }
};

$("form-deposer").addEventListener("submit", async e => {
    e.stopImmediatePropagation(); e.preventDefault();
    if ($("dep-etape2").hidden) { if (etape1Valide()) afficherEtape(2); return; }
    if (!etape1Valide()) { afficherEtape(1); return; }
    const btn = $("dep-publier"); btn.disabled = true;
    const idEdit = annonceEnEdition;
    try {
        const prix = $("dep-prix").value;
        const ligne = {
            user_id: utilisateurConnecte ? utilisateurConnecte.id : null,
            categorie_id: catIds[categorieDbPour($("dep-categorie").value, $("dep-souscat").value)] || catIds["Autres"],
            titre: $("dep-titre").value.trim(), description: $("dep-description").value.trim(),
            ville: $("dep-ville").value, prix: prix ? parseFloat(prix) : null,
            telephone: $("dep-telephone").value.trim(), localisation: $("dep-localisation").value.trim(),
            quartier: $("dep-quartier").value.trim(),
            attributs: window.lireAttributsDepot ? window.lireAttributsDepot() : {}
        };
        if ($("dep-souscat").value) ligne.sous_categorie = $("dep-souscat").value;
        if (idEdit !== null) { await enregistrerModification(idEdit, ligne); return; }
        /* Les médias partent d'abord, puis l'annonce est enregistrée en une seule fois, « en attente » de validation */
        const meds = [];
        for (const [i, m] of mediasDepot.entries()) meds.push({ type: m.type, url: await envoyerMedia(m, "annonces"), ordre: i });
        const { error } = await sb.rpc("deposer_annonce", { p_annonce: ligne, p_medias: meds });
        if (error) throw error;
        $("form-deposer").reset(); mediasDepot.length = 0; dessinerDepot();
        fermerModal("modal-deposer");
        await chargerAnnonces(); choisirCategorie("toutes");
        await majModeration();
        alert(estAdmin ? "Annonce publiée avec succès !" : tv("envoyee"));
    } catch (err) { erreur("Publication impossible.", err); }
    finally { btn.disabled = false; }
}, true);

/* ---------- Flash info (admin) ---------- */
$("form-ajouter-flash").addEventListener("submit", async e => {
    e.stopImmediatePropagation(); e.preventDefault();
    if (!estAdmin) return;
    try {
        const champs = { titre: $("f-titre").value.trim(), texte: $("f-contenu").value };
        const prio = Number($("f-priorite").value) || 1, avant = flashEnEdition !== null ? flashs.find(x => String(x.id) === String(flashEnEdition)) : null;
        if (prio !== 1 || (avant && (Number(avant.priorite) || 1) !== 1)) champs.priorite = prio;
        let id = flashEnEdition;
        if (id !== null) { const r = await sb.from("flashs").update(champs).eq("id", id); if (r.error) throw r.error; await sb.from("flash_medias").delete().eq("flash_id", id); }
        else { const r = await sb.from("flashs").insert(champs).select("id").single(); if (r.error) throw r.error; id = r.data.id; }
        const meds = [];
        for (const [i, m] of mediasFlash.entries()) meds.push({ flash_id: id, type: m.type, url: await envoyerMedia(m, "flash"), ordre: i });
        if (meds.length) { const r = await sb.from("flash_medias").insert(meds); if (r.error) throw r.error; }
        await chargerFlashs(); afficherFlashs(); annulerEditionFlash(); fermerModal("modal-gerer-flash");
    } catch (err) { erreur("Enregistrement du flash impossible.", err); }
}, true);

async function supprimerFlash(id) {
    if (!estAdmin || !confirm("Supprimer ce flash ?")) return;
    const { error } = await sb.from("flashs").delete().eq("id", id);
    if (error) return erreur("Suppression impossible.", error);
    await chargerFlashs(); afficherFlashs();
    if (String(flashEnEdition) === String(id)) annulerEditionFlash(); else rafraichirListeFlash();
};

/* ---------- Démarrage ---------- */
(async () => {
    await chargerCategories();
    await appliquerSession((await sb.auth.getSession()).data.session);
    await Promise.all([chargerAnnonces(), chargerFlashs(), chargerVisites(), chargerInfos()]);
    majUI();
    const p = new URLSearchParams(location.search).get("annonce");
    if (p) voirDetailAnnonce(p);
})();

/* ==================================================================
   5. EXTENSIONS (filtres, demander un service, appareil photo, contact, PWA)
   ================================================================== */
/* Nador-Service : extensions — à charger APRÈS supabase-data.js
   1 catégories/sous-catégories · 2 appareil photo (7 photos) · 3 « Publier » · 4 appli installable
   6 contact masqué · 7 contrôle des numéros · 8 recherche avancée · 9 filtres dynamiques · 10 « Demander un service » */
(function () {
const T = (fr, en, ar, es) => idxLangue() === 3 ? (es ?? esDe(fr) ?? en) : [fr, en, ar][idxLangue()];

// CODE CORRIGÉ :
const nz = s => norm(s).replace(/[\u064B-\u065F\u0640]/g, "").replace(/[\u0622\u0623\u0625]/g, "a").replace(/\?/g, "");

/* darija écrite en chiffres : 7?h, 9?q, 3/2?a, 5?k, 8?g ; lettres doublées réduites */
const dz = s => nz(s).replace(/7/g, "h").replace(/9/g, "q").replace(/[23]/g, "a").replace(/5/g, "k").replace(/8/g, "g").replace(/(.)\1+/g, "$1").replace(/[^a-z0-9\u0600-\u06FF]+/g, " ").trim();

/* ===== 1. Catégories : Artisans / Transport & logistique / Produits & matériels + Infos pratiques ===== */
const CAT_ORDRE = GROUPES.map(g => [g.nom.fr, g.cle]);

/* Sous-panneau : colonne claire à droite de la catégorie */
const _menu = ouvrirMenuSousCat;
ouvrirMenuSousCat = function (btn) {
    _menu(btn);
    if (!menuSousCat || menuSousCat.hidden) return;
    const r = btn.getBoundingClientRect(), w = menuSousCat.offsetWidth, rtl = document.dir === "rtl";
    let left = rtl ? r.left - w + 18 : r.right - 18;
    menuSousCat.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + "px";
    menuSousCat.style.top = (r.bottom + 4) + "px";
};

/* ===== Textes traduits ===== */
const TR = [
 ["btn_publier_top", "➕ Publier", "➕ Post", "➕ انشر"],
 ["deposer_titre", "📝 Publier une annonce", "📝 Post an ad", "📝 انشر إعلانًا"],
 ["btn_publier", "Publier", "Publish", "نشر"],
 ["btn_demander", "🙋 Demander un service", "🙋 Request a service", "🙋 اطلب خدمة"],
 ["btn_installer", "📲 Installer l'application", "📲 Install the app", "📲 تثبيت التطبيق"],
 ["lien_confid", "Politique de confidentialité", "Privacy policy", "سياسة الخصوصية"],
 ["lbl_region", "Région", "Region", "الجهة"], ["lbl_quartier", "Quartier", "Neighbourhood", "الحي"], ["lbl_secteur", "Secteur / domaine", "Sector / field", "القطاع / المجال"],
 ["info_medias", "7 photos maximum (appareil photo ou galerie) · vidéos 2 Mo max · facultatif", "7 photos max (camera or gallery) · videos 2 MB max · optional", "7 صور كحد أقصى (الكاميرا أو المعرض) · فيديوهات 2 ميغابايت كحد أقصى · اختياري"],
 ["placeholder_recherche", "Rechercher une annonce, un service...", "Search an ad, a service...", "ابحث عن إعلان أو خدمة...", "Buscar un anuncio, un servicio..."],
 ["tagline", "Services professionnels à Nador", "Professional services in Nador", "خدمات مهنية في الناظور", "Servicios profesionales en Nador"],
 ["nav_accueil", "Accueil", "Home", "الرئيسية", "Inicio"],
 ["nav_favoris", "Favoris", "Favourites", "المفضلة", "Favoritos"],
 ["nav_messages", "Messages", "Messages", "الرسائل", "Mensajes"],
 ["nav_profil", "Profil", "Profile", "حسابي", "Perfil"],
 ["vide_titre", "Aucune annonce pour le moment", "No ads yet", "لا توجد إعلانات حاليا", "Aún no hay anuncios"],
 ["vide_sous", "Soyez le premier à publier une annonce et à dynamiser la communauté !", "Be the first to post an ad and bring the community to life!", "كن أول من ينشر إعلانًا وساهم في تنشيط المجتمع!", "¡Sé el primero en publicar un anuncio y dinamiza la comunidad!"],
 ["vide_btn", "Publier la première annonce", "Post the first ad", "انشر أول إعلان", "Publicar el primer anuncio"],
 ["fav_titre", "Mes favoris", "My favourites", "مفضلتي", "Mis favoritos"],
 ["fav_vide_titre", "Aucun favori pour le moment", "No favourites yet", "لا توجد مفضلات بعد", "Aún no hay favoritos"],
 ["fav_vide_sous", "Touchez le cœur d'une annonce pour la retrouver ici.", "Tap the heart on an ad to find it here.", "اضغط على القلب في أي إعلان لتجده هنا.", "Toca el corazón de un anuncio para encontrarlo aquí."],
 ["fav_ajouter", "Ajouter aux favoris", "Add to favourites", "أضف إلى المفضلة", "Añadir a favoritos"],
 ["fav_retirer", "Retirer des favoris", "Remove from favourites", "إزالة من المفضلة", "Quitar de favoritos"],
 ["filtres", "Filtres", "Filters", "تصفية", "Filtros"]
];
TR.forEach(x => ajoutTrad(...x));

const REGIONS = ["Tanger-Tétouan-Al Hoceïma", "L'Oriental", "Fès-Meknès", "Rabat-Salé-Kénitra", "Béni Mellal-Khénifra", "Casablanca-Settat", "Marrakech-Safi", "Drâa-Tafilalet", "Souss-Massa", "Guelmim-Oued Noun", "Laâyoune-Sakia El Hamra", "Dakhla-Oued Ed-Dahab"];

/* ===== 9. Champs dynamiques par catégorie / sous-catégorie : [clé, fr, en, ar, type(n|t|s), options] ===== */
const MARQUE = ["marque", "Marque", "Brand", "الماركة", "t"], KM = ["km", "Kilométrage (km)", "Mileage (km)", "عدد الكيلومترات (كم)", "n"], ANNEE = ["annee", "Année", "Year", "السنة", "n"];
const ETAT = ["etat", "État", "Condition", "الحالة", "s", [["Neuf", "New", "جديد"], ["Occasion", "Used", "مستعمل"]]];
const F = {
 "logement": [["surface", "Surface (m²)", "Area (m²)", "المساحة (م²)", "n"], ["chambres", "Chambres", "Bedrooms", "الغرف", "n"], ["meuble", "Meublé", "Furnished", "مفروش", "s", [["Oui", "Yes", "نعم"], ["Non", "No", "لا"]]]],
 "voitures": [MARQUE, ["modele", "Modèle", "Model", "الطراز", "t"], ANNEE, KM, ["carburant", "Carburant", "Fuel", "الوقود", "s", [["Essence", "Petrol", "بنزين"], ["Diesel", "Diesel", "ديزل"], ["Hybride", "Hybrid", "هجين"], ["Électrique", "Electric", "كهربائي"]]], ["boite", "Boîte de vitesse", "Gearbox", "علبة السرعة", "s", [["Manuelle", "Manual", "يدوية"], ["Automatique", "Automatic", "أوتوماتيكية"]]]],
 "motos": [MARQUE, ANNEE, KM, ["cylindree", "Cylindrée (cc)", "Engine (cc)", "الحجم (سم³)", "n"]],
 "telephones": [MARQUE, ["stockage", "Stockage (Go)", "Storage (GB)", "التخزين (غيغا)", "n"], ETAT],
 "ordinateurs": [MARQUE, ["ram", "RAM (Go)", "RAM (GB)", "الذاكرة العشوائية (غيغا)", "n"], ETAT],
 "tablettes": [MARQUE, ETAT],
 "offres d'emploi": [["contrat", "Contrat", "Contract", "العقد", "s", [["CDI", "Permanent", "دائم"], ["CDD", "Fixed-term", "محدد المدة"], ["Temps partiel", "Part-time", "دوام جزئي"]]]],
 "formation": [["mode", "Mode", "Mode", "النمط", "s", [["Présentiel", "In person", "حضوري"], ["En ligne", "Online", "عبر الإنترنت"]]], ["niveau", "Niveau", "Level", "المستوى", "t"]]
};
const ALLF = {}; Object.values(F).flat().forEach(f => ALLF[f[0]] = f);
const champsPour = (sous, cat) => F[norm(sous || "")] || F[SOUS_SECTION[norm(sous || "")]] || F[cat] || [];
const lib = f => idxLangue() === 3 ? (ES_CHAMPS[f[0]] || f[2]) : f[1 + idxLangue()];
const optLib = (f, v) => { const o = (f[5] || []).find(x => x[0] === v); return o ? (idxLangue() === 3 ? (ES_OPT[o[0]] || o[1]) : o[idxLangue()]) : v; };
const $q = id => document.getElementById(id);

function champHTML(f, pre, vide) {
    const id = pre + f[0];
    if (f[4] === "s") return `<div class="form-group"><label for="${id}">${esc(lib(f))}</label><select id="${id}" data-f="${f[0]}" data-b="eq"><option value="">${vide}</option>${f[5].map(o => `<option value="${esc(o[0])}">${esc(optLib(f, o[0]))}</option>`).join("")}</select></div>`;
    if (f[4] === "n" && pre === "flt-") return `<div class="form-group"><label>${esc(lib(f))}</label><span class="plage"><input type="number" min="0" placeholder="min" data-f="${f[0]}" data-b="min"><input type="number" min="0" placeholder="max" data-f="${f[0]}" data-b="max"></span></div>`;
    return `<div class="form-group"><label for="${id}">${esc(lib(f))}</label><input id="${id}" type="${f[4] === "n" ? "number" : "text"}" ${f[4] === "n" ? 'min="0"' : 'maxlength="60"'} data-f="${f[0]}" data-b="has"></div>`;
}

/* ===== Prestations à afficher aux clients : cochées automatiquement selon la sous-catégorie ===== */
const OPTS = {
 devis: ["Devis gratuit", "Free quote", "عرض سعر مجاني", "Presupuesto gratuito"],
 dom: ["Déplacement à domicile", "Home visits", "التنقل إلى المنزل", "Desplazamiento a domicilio"],
 urg: ["Interventions urgentes 24h/24", "Urgent call-outs 24/7", "تدخلات عاجلة 24/24", "Urgencias 24 h"],
 gar: ["Travail garanti", "Work guaranteed", "عمل مضمون", "Trabajo garantizado"],
 mat: ["Matériel et fournitures inclus", "Materials included", "المعدات والمواد مشمولة", "Material incluido"],
 rdv: ["Sur rendez-vous", "By appointment", "بموعد مسبق", "Con cita previa"],
 exp: ["Expérience confirmée", "Proven experience", "خبرة مؤكدة", "Experiencia demostrada"],
 dispo: ["Disponible immédiatement", "Available now", "متاح فورا", "Disponible de inmediato"],
 indiv: ["Cours individuels", "One-to-one lessons", "دروس فردية", "Clases individuales"],
 grp: ["Cours en groupe", "Group lessons", "دروس جماعية", "Clases en grupo"],
 cdom: ["Cours à domicile", "Lessons at home", "دروس بالمنزل", "Clases a domicilio"],
 enl: ["Cours en ligne", "Online lessons", "دروس عن بعد", "Clases en línea"],
 essai: ["Séance d'essai gratuite", "Free trial session", "حصة تجريبية مجانية", "Clase de prueba gratuita"],
 cert: ["Attestation ou diplôme délivré", "Certificate issued", "تسليم شهادة أو دبلوم", "Certificado o diploma"],
 insc: ["Inscriptions ouvertes", "Enrolment open", "التسجيل مفتوح", "Inscripciones abiertas"],
 fin: ["Facilités de paiement", "Payment plans", "تسهيلات في الأداء", "Facilidades de pago"],
 visite: ["Visite possible", "Viewings available", "إمكانية المعاينة", "Visitas posibles"],
 neg: ["Prix négociable", "Negotiable price", "السعر قابل للتفاوض", "Precio negociable"],
 doc: ["Papiers en règle", "Papers in order", "الوثائق قانونية", "Documentación en regla"],
 essaiv: ["Essai possible", "Test drive possible", "إمكانية التجربة", "Se puede probar"],
 liv: ["Livraison possible", "Delivery available", "التوصيل متاح", "Entrega disponible"],
 chauf: ["Chauffeur possible", "Driver available", "مع سائق ممكن", "Conductor disponible"],
 ass: ["Assurance incluse", "Insurance included", "التأمين مشمول", "Seguro incluido"]
};
const OPTS_SOUS = {};
const defOpts = (noms, ids) => noms.forEach(n => { OPTS_SOUS[norm(n)] = ids; });
const OPTS_ART = ["devis", "dom", "mat", "gar", "rdv"];
defOpts(GROUPES[0].sections[0].subs, OPTS_ART);
defOpts(["Plombier", "Électricien", "Serrurier", "Climatisation et froid", "Vitrier et aluminium", "Mécanicien", "Réparation électroménager", "Réparation téléphone et informatique"], ["devis", "dom", "urg", "gar", "rdv"]);
defOpts(["Coiffure et beauté"], ["dom", "rdv", "mat"]);
defOpts(["Ménage et nettoyage"], ["devis", "dom", "mat", "rdv", "exp"]);
defOpts(["Couturier et tailleur"], ["devis", "rdv", "gar"]);
defOpts(["Photographe"], ["devis", "dom", "rdv"]);
defOpts(["Artisanat traditionnel"], ["devis", "liv", "rdv"]);
defOpts(["Traiteur et fêtes"], ["devis", "dom", "rdv", "liv"]);
defOpts(["Jardinage"], ["devis", "dom", "mat", "rdv"]);
defOpts(["Soutien scolaire", "Cours particuliers"], ["indiv", "grp", "cdom", "enl", "essai"]);
defOpts(["Auto-école"], ["insc", "cert", "essai", "fin"]);
defOpts(["Centres et écoles privées"], ["insc", "cert", "essai", "enl", "fin"]);
defOpts(["Musique et arts", "Sport et coaching"], ["indiv", "grp", "essai", "cdom"]);
defOpts(["Vente", "Terrains"], ["visite", "neg", "doc", "fin"]);
defOpts(["Location", "Locaux commerciaux"], ["visite", "neg", "doc", "dispo"]);
defOpts(["Location vacances", "Colocation"], ["visite", "dispo", "neg"]);
defOpts(["Voitures", "Motos", "Camions et utilitaires"], ["essaiv", "neg", "doc", "fin"]);
defOpts(["Pièces et accessoires"], ["liv", "neg", "gar"]);
defOpts(["Vélos"], ["essaiv", "neg", "liv"]);
defOpts(["Transport et déménagement"], ["devis", "urg", "ass", "mat"]);
defOpts(["Taxi et chauffeur"], ["dispo", "ass", "urg"]);
defOpts(["Location de voitures"], ["ass", "chauf", "dispo", "doc"]);
defOpts(["Livraison"], ["liv", "urg", "dispo", "devis"]);
/* ===== Tâches principales par métier / sous-catégorie : remplacent les anciennes cases génériques dans « Publier » =====
   (les anciens identifiants restent dans OPTS pour que les annonces déjà publiées s'affichent toujours) */
const defTaches = (sous, liste) => { OPTS_SOUS[norm(sous)] = liste.map((x, i) => { const id = "t_" + norm(sous).replace(/[^a-z0-9]+/g, "_") + "_" + (i + 1); OPTS[id] = [x[0], x[1], x[2], x[3]]; return id; }); };
defTaches("Plombier", [["Installation, rénovation et dépannage de plomberie", "Plumbing installation, renovation and repairs", "تركيب السباكة وتجديدها وإصلاحها", "Instalación, reforma y reparación de fontanería"], ["Recherche de fuites", "Leak detection", "كشف التسربات", "Detección de fugas"], ["Débouchage de canalisations", "Drain and pipe unblocking", "فتح انسداد القنوات", "Desatasco de tuberías"], ["Pose de robinetterie et d'appareils sanitaires", "Fitting taps and sanitary fixtures", "تركيب الحنفيات والتجهيزات الصحية", "Colocación de grifería y aparatos sanitarios"], ["Raccordement complet des salles de bain et cuisines", "Complete bathroom and kitchen plumbing connections", "الربط الكامل للحمامات والمطابخ", "Conexión completa de baños y cocinas"], ["Installation et réparation de chauffe-eau", "Water heater installation and repair", "تركيب وإصلاح سخانات الماء", "Instalación y reparación de calentadores de agua"]]);
defTaches("Électricien", [["Installation électrique complète (neuf et rénovation)", "Full electrical installation (new build and renovation)", "تركيب كهربائي كامل (جديد وترميم)", "Instalación eléctrica completa (obra nueva y reforma)"], ["Dépannage et recherche de pannes", "Troubleshooting and fault finding", "الإصلاح الاستعجالي وتحديد الأعطال", "Reparación de averías y localización de fallos"], ["Tableaux électriques et mise aux normes", "Electrical panels and safety compliance", "لوحات كهربائية والمطابقة للمعايير", "Cuadros eléctricos y adecuación a la normativa"], ["Pose de prises, interrupteurs, luminaires et spots", "Fitting sockets, switches, lights and spotlights", "تركيب المآخذ والمفاتيح والمصابيح والإضاءة الموجهة", "Colocación de enchufes, interruptores, lámparas y focos"], ["Interphone, vidéosurveillance et câblage réseau", "Intercom, CCTV and network cabling", "الاتصال الداخلي والمراقبة بالكاميرات وكابلات الشبكة", "Portero automático, videovigilancia y cableado de red"]]);
defTaches("Maçon", [["Construction de murs, dalles et fondations", "Building walls, slabs and foundations", "بناء الجدران والأسقف الخرسانية والأساسات", "Construcción de muros, forjados y cimientos"], ["Rénovation et agrandissement de maisons", "House renovation and extensions", "ترميم المنازل وتوسيعها", "Reforma y ampliación de viviendas"], ["Enduits, crépi et façades", "Rendering, plastering and facades", "الطلاء بالملاط والجبس والواجهات", "Revocos, enlucidos y fachadas"], ["Étanchéité de terrasses et de toitures", "Terrace and roof waterproofing", "عزل المصطبات والأسطح", "Impermeabilización de terrazas y tejados"], ["Clôtures, escaliers et petits ouvrages", "Fences, stairs and small structures", "الأسوار والدرج والأشغال الصغيرة", "Vallas, escaleras y pequeñas obras"]]);
defTaches("Peintre", [["Peinture intérieure et extérieure", "Interior and exterior painting", "الصباغة الداخلية والخارجية", "Pintura interior y exterior"], ["Préparation des murs : ponçage, enduit, rebouchage", "Wall preparation: sanding, filler, patching", "تحضير الجدران: صقل وتعجين وسد الشقوق", "Preparación de paredes: lijado, masilla y relleno"], ["Peinture décorative et finitions", "Decorative painting and finishes", "الصباغة الزخرفية واللمسات النهائية", "Pintura decorativa y acabados"], ["Peinture de portes, fenêtres et boiseries", "Painting doors, windows and woodwork", "صباغة الأبواب والنوافذ والأخشاب", "Pintura de puertas, ventanas y carpintería"], ["Ravalement de façades", "Facade renovation", "ترميم الواجهات", "Renovación de fachadas"]]);
defTaches("Carreleur et zellige", [["Pose de carrelage au sol et au mur", "Floor and wall tiling", "تركيب البلاط على الأرضيات والجدران", "Colocación de azulejos en suelos y paredes"], ["Pose de zellige et de mosaïque", "Zellige and mosaic installation", "تركيب الزليج والفسيفساء", "Colocación de zellige y mosaico"], ["Carrelage complet de salles de bain et cuisines", "Complete bathroom and kitchen tiling", "تبليط الحمامات والمطابخ كاملة", "Alicatado completo de baños y cocinas"], ["Dépose et remplacement de carrelage", "Removal and replacement of tiles", "نزع البلاط واستبداله", "Retirada y sustitución de baldosas"], ["Pose de marbre et de pierre", "Marble and stone installation", "تركيب الرخام والحجر", "Colocación de mármol y piedra"]]);
defTaches("Menuisier", [["Fabrication de portes et fenêtres en bois", "Making wooden doors and windows", "صناعة الأبواب والنوافذ الخشبية", "Fabricación de puertas y ventanas de madera"], ["Placards, dressings et cuisines sur mesure", "Custom wardrobes, dressing rooms and kitchens", "خزائن وغرف ملابس ومطابخ حسب الطلب", "Armarios, vestidores y cocinas a medida"], ["Meubles sur mesure", "Made-to-measure furniture", "أثاث حسب المقاس", "Muebles a medida"], ["Pose de parquet et de plafonds en bois", "Parquet flooring and wooden ceilings", "تركيب الباركيه والأسقف الخشبية", "Instalación de parqué y techos de madera"], ["Réparation et rénovation de menuiseries", "Repair and renovation of joinery", "إصلاح النجارة وترميمها", "Reparación y renovación de carpintería"]]);
defTaches("Soudeur et ferronnier", [["Portes, portails et grilles en fer", "Iron doors, gates and grilles", "أبواب وبوابات وشبابيك حديدية", "Puertas, portones y rejas de hierro"], ["Garde-corps, rampes et escaliers métalliques", "Railings, handrails and metal stairs", "حواجز ودرابزين وسلالم معدنية", "Barandillas, pasamanos y escaleras metálicas"], ["Structures métalliques, hangars et auvents", "Metal structures, sheds and canopies", "هياكل معدنية وحظائر ومظلات", "Estructuras metálicas, naves y marquesinas"], ["Ferronnerie d'art", "Decorative ironwork", "الحدادة الفنية", "Forja artística"], ["Soudure et réparation sur chantier ou en atelier", "Welding and repairs on site or in the workshop", "اللحام والإصلاح في الورش أو في الموقع", "Soldadura y reparaciones en obra o en taller"]]);
defTaches("Plâtrier", [["Faux plafonds en plâtre", "Plaster false ceilings", "أسقف مستعارة من الجبس", "Falsos techos de escayola"], ["Corniches et décorations en plâtre", "Plaster cornices and decorations", "كرانيش وزخارف جبسية", "Molduras y decoraciones de escayola"], ["Cloisons et enduits de plâtre", "Plaster partitions and coatings", "حواجز وطلاء بالجبس", "Tabiques y enlucidos de yeso"], ["Éclairage intégré et gorges lumineuses", "Built-in lighting and cove lighting", "إضاءة مدمجة وتجاويف مضيئة", "Iluminación integrada y molduras luminosas"], ["Rénovation et réparation de plâtrerie", "Plasterwork renovation and repair", "ترميم وإصلاح أعمال الجبس", "Renovación y reparación de yeserías"]]);
defTaches("Mécanicien", [["Diagnostic et dépannage", "Diagnostics and breakdown repair", "التشخيص والإصلاح الاستعجالي", "Diagnóstico y reparación de averías"], ["Vidange, filtres et entretien courant", "Oil change, filters and routine servicing", "تغيير الزيت والمرشحات والصيانة العادية", "Cambio de aceite, filtros y mantenimiento habitual"], ["Freins, suspension et embrayage", "Brakes, suspension and clutch", "الفرامل والتعليق والقابض", "Frenos, suspensión y embrague"], ["Réparation du moteur et de la boîte de vitesses", "Engine and gearbox repair", "إصلاح المحرك وعلبة السرعة", "Reparación de motor y caja de cambios"], ["Électricité et climatisation automobile", "Car electrics and air conditioning", "كهرباء السيارات وتكييفها", "Electricidad y aire acondicionado del automóvil"]]);
defTaches("Climatisation et froid", [["Installation de climatiseurs", "Air conditioner installation", "تركيب المكيفات", "Instalación de aires acondicionados"], ["Entretien et nettoyage de climatiseurs", "Air conditioner servicing and cleaning", "صيانة المكيفات وتنظيفها", "Mantenimiento y limpieza de aires acondicionados"], ["Recharge de gaz et recherche de fuites", "Gas refill and leak detection", "تعبئة الغاز وكشف التسربات", "Recarga de gas y detección de fugas"], ["Dépannage de réfrigérateurs et congélateurs", "Fridge and freezer repair", "إصلاح الثلاجات والمجمدات", "Reparación de frigoríficos y congeladores"], ["Chambres froides et vitrines réfrigérées", "Cold rooms and refrigerated display cases", "غرف التبريد وواجهات العرض المبردة", "Cámaras frigoríficas y vitrinas refrigeradas"]]);
defTaches("Serrurier", [["Ouverture de portes et dépannage urgent", "Door opening and emergency call-outs", "فتح الأبواب والتدخل العاجل", "Apertura de puertas y urgencias"], ["Changement et pose de serrures", "Lock replacement and fitting", "تغيير الأقفال وتركيبها", "Cambio y colocación de cerraduras"], ["Portes blindées et serrures de sécurité", "Security doors and high-security locks", "أبواب مصفحة وأقفال الأمان", "Puertas blindadas y cerraduras de seguridad"], ["Duplication de clés et clés de voiture", "Key cutting and car keys", "نسخ المفاتيح ومفاتيح السيارات", "Copia de llaves y llaves de coche"], ["Rideaux métalliques et portails", "Roller shutters and gates", "الستائر المعدنية والبوابات", "Persianas metálicas y portones"]]);
defTaches("Vitrier et aluminium", [["Fenêtres, portes et baies en aluminium", "Aluminium windows, doors and glass walls", "نوافذ وأبواب وواجهات من الألمنيوم", "Ventanas, puertas y cerramientos de aluminio"], ["Pose et remplacement de vitres", "Glass fitting and replacement", "تركيب الزجاج واستبداله", "Colocación y sustitución de cristales"], ["Double vitrage", "Double glazing", "الزجاج المزدوج", "Doble acristalamiento"], ["Vérandas, garde-corps et vitrines", "Verandas, railings and shop fronts", "الفرندات والدرابزين وواجهات المحلات", "Porches acristalados, barandillas y escaparates"], ["Miroirs et cabines de douche", "Mirrors and shower enclosures", "المرايا وحجرات الدوش", "Espejos y mamparas de ducha"]]);
defTaches("Couturier et tailleur", [["Confection sur mesure (djellaba, caftan, costumes)", "Made-to-measure garments (djellaba, kaftan, suits)", "خياطة حسب المقاس (جلابة وقفطان وبدلات)", "Confección a medida (chilaba, caftán, trajes)"], ["Retouches et réparations", "Alterations and repairs", "التعديلات والإصلاحات", "Arreglos y reparaciones"], ["Broderie et finitions à la main", "Embroidery and hand finishing", "التطريز واللمسات اليدوية", "Bordado y acabados a mano"], ["Tenues de mariage et de cérémonie", "Wedding and ceremony outfits", "ملابس الأعراس والمناسبات", "Trajes de boda y ceremonia"], ["Rideaux et linge de maison", "Curtains and home linen", "الستائر والأغطية المنزلية", "Cortinas y ropa de hogar"]]);
defTaches("Coiffure et beauté", [["Coupes femmes, hommes et enfants", "Cuts for women, men and children", "قصات للنساء والرجال والأطفال", "Cortes para mujer, hombre y niños"], ["Coloration, mèches et soins capillaires", "Colouring, highlights and hair care", "الصباغة والخصلات والعناية بالشعر", "Coloración, mechas y cuidado capilar"], ["Brushing et coiffures de fête", "Blow-dry and party hairstyles", "تسريحات الشعر والحفلات", "Peinados y recogidos de fiesta"], ["Maquillage et soins du visage", "Make-up and facials", "المكياج والعناية بالوجه", "Maquillaje y cuidados faciales"], ["Manucure, pédicure et épilation", "Manicure, pedicure and waxing", "مانيكير وبيديكير وإزالة الشعر", "Manicura, pedicura y depilación"], ["Henné et soins du corps", "Henna and body care", "الحناء والعناية بالجسم", "Henna y cuidado corporal"]]);
defTaches("Ménage et nettoyage", [["Ménage régulier à domicile", "Regular home cleaning", "تنظيف منزلي منتظم", "Limpieza regular a domicilio"], ["Grand nettoyage et désinfection", "Deep cleaning and disinfection", "تنظيف شامل وتعقيم", "Limpieza a fondo y desinfección"], ["Nettoyage de fin de chantier et de déménagement", "Post-construction and move-out cleaning", "تنظيف ما بعد الأشغال والانتقال", "Limpieza tras obras y mudanzas"], ["Nettoyage de vitres, canapés et tapis", "Window, sofa and carpet cleaning", "تنظيف الزجاج والأرائك والزرابي", "Limpieza de cristales, sofás y alfombras"], ["Nettoyage de bureaux et de commerces", "Office and shop cleaning", "تنظيف المكاتب والمحلات", "Limpieza de oficinas y comercios"]]);
defTaches("Jardinage", [["Entretien de jardins et de pelouses", "Garden and lawn maintenance", "صيانة الحدائق والمروج", "Mantenimiento de jardines y césped"], ["Taille d'arbres, de haies et de palmiers", "Tree, hedge and palm trimming", "تقليم الأشجار والأسيجة والنخيل", "Poda de árboles, setos y palmeras"], ["Plantation et aménagement paysager", "Planting and landscaping", "الغرس وتهيئة المساحات الخضراء", "Plantación y paisajismo"], ["Installation de systèmes d'arrosage", "Irrigation system installation", "تركيب أنظمة السقي", "Instalación de sistemas de riego"], ["Évacuation des déchets verts", "Green waste removal", "إزالة النفايات الخضراء", "Retirada de restos vegetales"]]);
defTaches("Réparation électroménager", [["Réparation de machines à laver", "Washing machine repair", "إصلاح الغسالات", "Reparación de lavadoras"], ["Réparation de réfrigérateurs et congélateurs", "Fridge and freezer repair", "إصلاح الثلاجات والمجمدات", "Reparación de frigoríficos y congeladores"], ["Réparation de fours, cuisinières et plaques", "Oven, cooker and hob repair", "إصلاح الأفران والطباخات والمواقد", "Reparación de hornos, cocinas y placas"], ["Chauffe-eau, lave-vaisselle et petits appareils", "Water heaters, dishwashers and small appliances", "سخانات الماء وغسالات الأواني والأجهزة الصغيرة", "Calentadores, lavavajillas y pequeños electrodomésticos"], ["Diagnostic et remplacement de pièces", "Diagnosis and parts replacement", "التشخيص واستبدال القطع", "Diagnóstico y sustitución de piezas"]]);
defTaches("Réparation téléphone et informatique", [["Changement d'écran, de batterie et de connecteur", "Screen, battery and charging-port replacement", "تغيير الشاشة والبطارية ومنفذ الشحن", "Cambio de pantalla, batería y conector de carga"], ["Réparation et dépannage d'ordinateurs", "Computer repair and troubleshooting", "إصلاح الحواسيب والتدخل الاستعجالي", "Reparación y asistencia de ordenadores"], ["Installation de Windows et de logiciels", "Windows and software installation", "تثبيت ويندوز والبرامج", "Instalación de Windows y programas"], ["Récupération de données et suppression de virus", "Data recovery and virus removal", "استرجاع المعطيات وإزالة الفيروسات", "Recuperación de datos y eliminación de virus"], ["Installation Wi-Fi, réseau et imprimantes", "Wi-Fi, network and printer setup", "تركيب الواي فاي والشبكة والطابعات", "Instalación de wifi, red e impresoras"]]);
defTaches("Artisanat traditionnel", [["Poterie et céramique", "Pottery and ceramics", "الفخار والخزف", "Cerámica y alfarería"], ["Tapis, tissage et vannerie", "Rugs, weaving and basketry", "الزرابي والنسيج وصناعة السلال", "Alfombras, tejidos y cestería"], ["Maroquinerie et cuir (babouches, sacs)", "Leatherwork (babouches, bags)", "الجلد (البلغة والحقائب)", "Marroquinería y cuero (babuchas, bolsos)"], ["Objets en cuivre, en bois et bijoux", "Copper and wooden items and jewellery", "منتوجات النحاس والخشب والحلي", "Objetos de cobre y madera y joyería"], ["Créations sur commande", "Custom-made creations", "إبداعات حسب الطلب", "Creaciones por encargo"]]);
defTaches("Traiteur et fêtes", [["Repas et buffets pour mariages et fêtes", "Meals and buffets for weddings and parties", "وجبات وبوفيهات للأعراس والحفلات", "Comidas y buffets para bodas y fiestas"], ["Pâtisserie, gâteaux et pièces montées", "Pastries, cakes and tiered cakes", "حلويات وكعك وكعك متعدد الطوابق", "Pastelería, tartas y tartas de varios pisos"], ["Service et organisation de réceptions", "Reception service and organisation", "خدمة وتنظيم الحفلات", "Servicio y organización de recepciones"], ["Location de matériel et de décoration", "Equipment and decoration hire", "كراء المعدات والديكور", "Alquiler de material y decoración"], ["Plats à emporter et livraison", "Takeaway dishes and delivery", "وجبات جاهزة للأخذ والتوصيل", "Platos para llevar y entrega a domicilio"]]);
defTaches("Photographe", [["Reportage de mariages et d'événements", "Wedding and event coverage", "تغطية الأعراس والفعاليات", "Reportajes de bodas y eventos"], ["Séances portrait, famille et couple", "Portrait, family and couple sessions", "جلسات تصوير شخصية وعائلية وللأزواج", "Sesiones de retrato, familia y pareja"], ["Photos de produits et de commerces", "Product and business photography", "تصوير المنتجات والمحلات التجارية", "Fotografía de productos y negocios"], ["Vidéo, montage et prises de vue par drone", "Video, editing and drone footage", "الفيديو والمونتاج والتصوير بالدرون", "Vídeo, edición y tomas con dron"], ["Retouche et albums photo", "Retouching and photo albums", "التعديل وألبومات الصور", "Retoque y álbumes de fotos"]]);
defTaches("Soutien scolaire", [["Soutien en mathématiques et en sciences", "Maths and science tutoring", "دعم في الرياضيات والعلوم", "Refuerzo en matemáticas y ciencias"], ["Soutien en langues (français, arabe, anglais)", "Language tutoring (French, Arabic, English)", "دعم في اللغات (الفرنسية والعربية والإنجليزية)", "Refuerzo en idiomas (francés, árabe, inglés)"], ["Suivi des devoirs, du primaire au collège", "Homework support, primary to middle school", "مراجعة الواجبات من الابتدائي إلى الإعدادي", "Ayuda con los deberes, de primaria a secundaria"], ["Préparation aux examens et au baccalauréat", "Exam and baccalaureate preparation", "التحضير للامتحانات والباكالوريا", "Preparación de exámenes y bachillerato"], ["Cours à domicile ou en ligne", "Home or online lessons", "دروس بالمنزل أو عن بعد", "Clases a domicilio o en línea"]]);
defTaches("Cours particuliers", [["Cours individuels toutes matières", "One-to-one lessons in all subjects", "دروس فردية في جميع المواد", "Clases individuales de todas las materias"], ["Remise à niveau", "Catch-up lessons", "دروس التقوية", "Clases de recuperación"], ["Préparation aux concours et aux examens", "Competitive exam and test preparation", "التحضير للمباريات والامتحانات", "Preparación de oposiciones y exámenes"], ["Petits groupes", "Small groups", "مجموعات صغيرة", "Grupos reducidos"], ["Cours à domicile ou en ligne", "Home or online lessons", "دروس بالمنزل أو عن بعد", "Clases a domicilio o en línea"]]);
defTaches("Langues", [["Cours de français, anglais, espagnol, arabe et amazigh", "French, English, Spanish, Arabic and Amazigh lessons", "دروس في الفرنسية والإنجليزية والإسبانية والعربية والأمازيغية", "Clases de francés, inglés, español, árabe y amazigh"], ["Préparation DELF, DALF, IELTS et TOEFL", "DELF, DALF, IELTS and TOEFL preparation", "التحضير لـ DELF وDALF وIELTS وTOEFL", "Preparación DELF, DALF, IELTS y TOEFL"], ["Conversation et expression orale", "Conversation and speaking practice", "المحادثة والتعبير الشفهي", "Conversación y expresión oral"], ["Cours pour enfants et pour adultes", "Lessons for children and adults", "دروس للأطفال والكبار", "Clases para niños y adultos"], ["Cours en ligne ou en présentiel", "Online or in-person lessons", "دروس عن بعد أو حضورية", "Clases en línea o presenciales"]]);
defTaches("Informatique", [["Bureautique : Word, Excel, PowerPoint", "Office skills: Word, Excel, PowerPoint", "المعلوميات المكتبية: Word وExcel وPowerPoint", "Ofimática: Word, Excel, PowerPoint"], ["Programmation et développement web", "Programming and web development", "البرمجة وتطوير المواقع", "Programación y desarrollo web"], ["Design graphique et montage vidéo", "Graphic design and video editing", "التصميم الغرافيكي ومونتاج الفيديو", "Diseño gráfico y edición de vídeo"], ["Maintenance, réseaux et sécurité", "Maintenance, networks and security", "الصيانة والشبكات والأمن", "Mantenimiento, redes y seguridad"], ["Initiation pour enfants et débutants", "Introduction for children and beginners", "تعليم أولي للأطفال والمبتدئين", "Iniciación para niños y principiantes"]]);
defTaches("Formation professionnelle", [["Formations qualifiantes aux métiers", "Vocational training for trades", "تكوينات مؤهلة في المهن", "Formación cualificante en oficios"], ["Stages pratiques en atelier", "Hands-on workshop training", "تداريب عملية في الورشة", "Prácticas en taller"], ["Attestation ou diplôme délivré", "Certificate or diploma issued", "تسليم شهادة أو دبلوم", "Certificado o diploma entregado"], ["Préparation à l'emploi et à la création d'activité", "Job and business start-up preparation", "التحضير للشغل وإحداث نشاط", "Preparación para el empleo y la creación de empresas"], ["Formation continue pour professionnels", "Continuing training for professionals", "تكوين مستمر للمهنيين", "Formación continua para profesionales"]]);
defTaches("Auto-école", [["Permis B : code et conduite", "Category B licence: theory and driving", "رخصة السياقة (ب): النظري والتطبيقي", "Permiso B: teórico y práctico"], ["Permis moto et poids lourds", "Motorcycle and heavy-vehicle licences", "رخصة الدراجات النارية والشاحنات الثقيلة", "Permiso de moto y vehículos pesados"], ["Cours de code en salle", "Classroom theory lessons", "دروس النظري داخل القاعة", "Clases teóricas en aula"], ["Heures de conduite supplémentaires", "Extra driving hours", "ساعات سياقة إضافية", "Horas de conducción adicionales"], ["Accompagnement jusqu'à l'examen", "Support up to the exam", "مواكبة إلى غاية الامتحان", "Acompañamiento hasta el examen"]]);
defTaches("Musique et arts", [["Instruments : guitare, piano, oud, violon…", "Instruments: guitar, piano, oud, violin…", "الآلات: غيتار وبيانو وعود وكمان…", "Instrumentos: guitarra, piano, laúd, violín…"], ["Chant", "Singing", "الغناء", "Canto"], ["Dessin et peinture", "Drawing and painting", "الرسم والتلوين", "Dibujo y pintura"], ["Danse et théâtre", "Dance and theatre", "الرقص والمسرح", "Danza y teatro"], ["Cours pour enfants et pour adultes", "Lessons for children and adults", "دروس للأطفال والكبار", "Clases para niños y adultos"]]);
defTaches("Sport et coaching", [["Coaching sportif individuel", "One-to-one sports coaching", "تدريب رياضي فردي", "Entrenamiento deportivo individual"], ["Cours collectifs : fitness, aérobic, musculation", "Group classes: fitness, aerobics, strength training", "حصص جماعية: لياقة وإيروبيك وبناء الأجسام", "Clases colectivas: fitness, aeróbic, musculación"], ["Arts martiaux et sports de combat", "Martial arts and combat sports", "فنون قتالية ورياضات النزال", "Artes marciales y deportes de combate"], ["Natation et football pour enfants", "Swimming and football for children", "سباحة وكرة القدم للأطفال", "Natación y fútbol para niños"], ["Perte de poids et préparation physique", "Weight loss and physical conditioning", "إنقاص الوزن والتحضير البدني", "Pérdida de peso y preparación física"]]);
defTaches("Centres et écoles privées", [["Enseignement de la maternelle au lycée", "Teaching from nursery to high school", "التعليم من الروض إلى الثانوي", "Enseñanza de infantil a bachillerato"], ["Préparation aux examens et aux concours", "Exam and entrance-test preparation", "التحضير للامتحانات والمباريات", "Preparación de exámenes y pruebas de acceso"], ["Soutien et activités parascolaires", "Extra support and after-school activities", "الدعم والأنشطة الموازية", "Refuerzo y actividades extraescolares"], ["Formations pour adultes", "Adult courses", "تكوينات للكبار", "Cursos para adultos"], ["Visite de l'établissement et inscriptions", "School visits and enrolment", "زيارة المؤسسة والتسجيل", "Visita al centro e inscripción"]]);
defTaches("Vente", [["Vente d'appartements, de villas et de maisons", "Apartments, villas and houses for sale", "بيع الشقق والفيلات والمنازل", "Venta de pisos, chalets y casas"], ["Organisation des visites", "Arranging viewings", "تنظيم الزيارات", "Organización de visitas"], ["Estimation du bien", "Property valuation", "تقييم العقار", "Tasación del inmueble"], ["Aide pour les papiers et les démarches", "Help with paperwork and procedures", "المساعدة في الوثائق والمساطر", "Ayuda con documentos y trámites"], ["Conseil en financement", "Financing advice", "استشارة في التمويل", "Asesoramiento de financiación"]]);
defTaches("Location", [["Location d'appartements, de studios et de maisons", "Apartments, studios and houses to rent", "كراء الشقق والاستوديوهات والمنازل", "Alquiler de pisos, estudios y casas"], ["Logements meublés ou vides", "Furnished or unfurnished homes", "سكن مفروش أو غير مفروش", "Viviendas amuebladas o sin amueblar"], ["Organisation des visites", "Arranging viewings", "تنظيم الزيارات", "Organización de visitas"], ["Contrat de location en règle", "Proper rental contract", "عقد كراء قانوني", "Contrato de alquiler en regla"], ["Gestion locative", "Property management", "تدبير الكراء", "Gestión de alquileres"]]);
defTaches("Location vacances", [["Appartements et villas de vacances", "Holiday apartments and villas", "شقق وفيلات للعطلة", "Apartamentos y chalets de vacaciones"], ["Location à la nuit, à la semaine ou au mois", "Rental by the night, week or month", "كراء بالليلة أو بالأسبوع أو بالشهر", "Alquiler por noche, semana o mes"], ["Équipements : Wi-Fi, climatisation, parking", "Amenities: Wi-Fi, air conditioning, parking", "التجهيزات: واي فاي وتكييف ومرآب", "Servicios: wifi, aire acondicionado, parking"], ["Accueil et remise des clés", "Welcome and key handover", "الاستقبال وتسليم المفاتيح", "Recepción y entrega de llaves"], ["Ménage et linge de maison", "Cleaning and linen", "التنظيف والأغطية", "Limpieza y ropa de cama"]]);
defTaches("Colocation", [["Chambres à partager", "Rooms to share", "غرف للمشاركة", "Habitaciones compartidas"], ["Charges incluses", "Bills included", "المصاريف مشمولة", "Gastos incluidos"], ["Cuisine, salon et pièces communes", "Kitchen, living room and shared spaces", "المطبخ والصالون والأماكن المشتركة", "Cocina, salón y zonas comunes"], ["Étudiants et jeunes actifs", "Students and young professionals", "الطلبة والشباب العاملون", "Estudiantes y jóvenes trabajadores"], ["Séjour de courte ou de longue durée", "Short or long stays", "إقامة قصيرة أو طويلة", "Estancia corta o larga"]]);
defTaches("Terrains", [["Vente de terrains constructibles", "Building plots for sale", "بيع أراض صالحة للبناء", "Venta de terrenos edificables"], ["Terrains agricoles", "Agricultural land", "أراض فلاحية", "Terrenos agrícolas"], ["Lotissements", "Housing developments", "تجزئات سكنية", "Urbanizaciones"], ["Titre foncier et papiers en règle", "Land title and proper documents", "رسم عقاري ووثائق قانونية", "Escritura y documentación en regla"], ["Aide pour les démarches de vente", "Help with the sales process", "المساعدة في مساطر البيع", "Ayuda con los trámites de venta"]]);
defTaches("Locaux commerciaux", [["Boutiques, magasins et cafés", "Shops, stores and cafés", "محلات تجارية ومتاجر ومقاهي", "Tiendas, locales y cafeterías"], ["Bureaux et plateaux", "Offices and open-plan floors", "مكاتب وطوابق مفتوحة", "Oficinas y plantas diáfanas"], ["Entrepôts et dépôts", "Warehouses and storage", "مستودعات ومخازن", "Almacenes y depósitos"], ["Locaux pour restaurants et activités", "Premises for restaurants and businesses", "محلات للمطاعم والأنشطة", "Locales para restaurantes y actividades"], ["Cession de fonds de commerce", "Sale of businesses", "تفويت الأصول التجارية", "Traspaso de negocios"]]);
defTaches("Voitures", [["Vente de voitures neuves et d'occasion", "New and used cars for sale", "بيع السيارات الجديدة والمستعملة", "Venta de coches nuevos y de ocasión"], ["Essai possible", "Test drive possible", "إمكانية التجربة", "Prueba posible"], ["Vérification des papiers et du kilométrage", "Paperwork and mileage checks", "التحقق من الوثائق وعدد الكيلومترات", "Revisión de documentos y kilometraje"], ["Facilités de paiement", "Payment plans", "تسهيلات في الأداء", "Facilidades de pago"], ["Reprise de votre ancien véhicule", "Trade-in of your old vehicle", "استرجاع سيارتك القديمة", "Aceptamos su vehículo antiguo como parte del pago"]]);
defTaches("Motos", [["Vente de motos et de scooters", "Motorcycles and scooters for sale", "بيع الدراجات النارية والسكوترات", "Venta de motos y scooters"], ["Essai possible", "Test ride possible", "إمكانية التجربة", "Prueba posible"], ["Papiers en règle", "Papers in order", "وثائق قانونية", "Documentación en regla"], ["Casques, accessoires et équipement", "Helmets, accessories and gear", "الخوذ والملحقات والتجهيزات", "Cascos, accesorios y equipamiento"], ["Reprise de votre ancienne moto", "Trade-in of your old bike", "استرجاع دراجتك القديمة", "Aceptamos su moto antigua como parte del pago"]]);
defTaches("Camions et utilitaires", [["Camions, camionnettes et fourgons", "Trucks, vans and light trucks", "شاحنات وشاحنات صغيرة وعربات", "Camiones, furgonetas y furgones"], ["Véhicules utilitaires pour professionnels", "Commercial vehicles for businesses", "مركبات نفعية للمهنيين", "Vehículos comerciales para profesionales"], ["Papiers et contrôle technique", "Papers and technical inspection", "الوثائق والفحص التقني", "Documentación e inspección técnica"], ["Facilités de paiement", "Payment plans", "تسهيلات في الأداء", "Facilidades de pago"], ["Livraison du véhicule", "Vehicle delivery", "تسليم المركبة", "Entrega del vehículo"]]);
defTaches("Pièces et accessoires", [["Pièces neuves et d'occasion", "New and used parts", "قطع جديدة ومستعملة", "Piezas nuevas y de segunda mano"], ["Accessoires et équipements", "Accessories and equipment", "ملحقات وتجهيزات", "Accesorios y equipamiento"], ["Pièces sur commande", "Parts to order", "قطع حسب الطلب", "Piezas bajo pedido"], ["Conseil et montage", "Advice and fitting", "نصيحة وتركيب", "Asesoramiento y montaje"], ["Livraison possible", "Delivery available", "التوصيل متاح", "Entrega disponible"]]);
defTaches("Vélos", [["Vélos pour adultes, enfants et VTT", "Bikes for adults, children and mountain bikes", "دراجات للكبار والأطفال ودراجات الجبال", "Bicicletas para adultos, niños y de montaña"], ["Vélos électriques", "Electric bikes", "دراجات كهربائية", "Bicicletas eléctricas"], ["Pièces et accessoires", "Parts and accessories", "قطع وملحقات", "Piezas y accesorios"], ["Réparation et entretien", "Repair and servicing", "إصلاح وصيانة", "Reparación y mantenimiento"], ["Livraison possible", "Delivery available", "التوصيل متاح", "Entrega disponible"]]);
defTaches("Transport et déménagement", [["Déménagement complet de maisons et de bureaux", "Full house and office removals", "ترحيل كامل للمنازل والمكاتب", "Mudanzas completas de casas y oficinas"], ["Emballage, démontage et remontage des meubles", "Packing, dismantling and reassembly of furniture", "التغليف وفك الأثاث وتركيبه", "Embalaje, desmontaje y montaje de muebles"], ["Transport de marchandises et de meubles", "Transport of goods and furniture", "نقل البضائع والأثاث", "Transporte de mercancías y muebles"], ["Camion avec chauffeur et manutentionnaires", "Truck with driver and handlers", "شاحنة مع سائق وعمال الشحن", "Camión con conductor y mozos"], ["Transport entre villes", "Inter-city transport", "النقل بين المدن", "Transporte entre ciudades"]]);
defTaches("Taxi et chauffeur", [["Courses en ville et trajets quotidiens", "City rides and daily trips", "مشاوير داخل المدينة وتنقلات يومية", "Carreras urbanas y trayectos diarios"], ["Transferts aéroport, gare et port", "Airport, station and port transfers", "التوصيل من وإلى المطار والمحطة والميناء", "Traslados a aeropuerto, estación y puerto"], ["Trajets entre villes", "Inter-city trips", "رحلات بين المدن", "Viajes entre ciudades"], ["Chauffeur privé pour mariages et événements", "Private driver for weddings and events", "سائق خاص للأعراس والمناسبات", "Chófer privado para bodas y eventos"], ["Disponible de nuit et le week-end", "Available at night and on weekends", "متاح ليلا وفي نهاية الأسبوع", "Disponible de noche y fines de semana"]]);
defTaches("Location de voitures", [["Location à la journée, à la semaine ou au mois", "Rental by the day, week or month", "كراء باليوم أو الأسبوع أو الشهر", "Alquiler por día, semana o mes"], ["Voitures économiques, familiales et de luxe", "Economy, family and luxury cars", "سيارات اقتصادية وعائلية وفاخرة", "Coches económicos, familiares y de lujo"], ["Chauffeur possible", "Driver available", "مع سائق ممكن", "Conductor disponible"], ["Livraison et récupération du véhicule", "Vehicle delivery and pick-up", "تسليم المركبة واسترجاعها", "Entrega y recogida del vehículo"], ["Assurance incluse", "Insurance included", "التأمين مشمول", "Seguro incluido"]]);
defTaches("Livraison", [["Livraison de colis et de courses", "Parcel and grocery delivery", "توصيل الطرود والمشتريات", "Entrega de paquetes y compras"], ["Livraison de repas et commissions express", "Meal delivery and express errands", "توصيل الوجبات والمهمات السريعة", "Entrega de comidas y recados exprés"], ["Livraison de meubles et de gros objets", "Furniture and bulky item delivery", "توصيل الأثاث والأغراض الكبيرة", "Entrega de muebles y objetos voluminosos"], ["Livraison entre villes", "Inter-city delivery", "التوصيل بين المدن", "Entrega entre ciudades"], ["Livraison le jour même", "Same-day delivery", "التوصيل في نفس اليوم", "Entrega el mismo día"]]);
/* Sous-catégories de « Transport & logistique » */
defTaches("Navettes aéroport et port", [["Transferts depuis et vers l'aéroport de Nador-Al Aroui", "Transfers to and from Nador-Al Aroui airport", "التوصيل من وإلى مطار الناظور العروي", "Traslados desde y hacia el aeropuerto de Nador-Al Aroui"], ["Transferts vers les ports de Beni Ansar et de Nador West Med", "Transfers to Beni Ansar and Nador West Med ports", "التوصيل إلى ميناءي بني أنصار وغرب المتوسط", "Traslados a los puertos de Beni Ansar y Nador West Med"], ["Accueil des voyageurs et aide avec les bagages", "Meet-and-greet and luggage assistance", "استقبال المسافرين ومساعدتهم في الحقائب", "Recepción de viajeros y ayuda con el equipaje"], ["Réservation à l'avance et tarifs fixes", "Advance booking and fixed fares", "حجز مسبق وأثمنة قارة", "Reserva anticipada y tarifas fijas"], ["Suivi des horaires de vols et de bateaux", "Flight and ferry schedule monitoring", "تتبع مواعيد الرحلات الجوية والبواخر", "Seguimiento de horarios de vuelos y ferris"]]);
defTaches("Transport touristique et excursions", [["Minibus et autocars pour groupes et familles", "Minibuses and coaches for groups and families", "حافلات صغيرة وكبيرة للمجموعات والعائلات", "Minibuses y autocares para grupos y familias"], ["Excursions et circuits dans l'Oriental et le Rif", "Excursions and tours across the Oriental and the Rif", "رحلات وجولات في الشرق والريف", "Excursiones y circuitos por el Oriental y el Rif"], ["Transport pour mariages, séminaires et événements", "Transport for weddings, seminars and events", "نقل للأعراس والندوات والمناسبات", "Transporte para bodas, seminarios y eventos"], ["Chauffeur-guide et circuits sur mesure", "Driver-guide and tailor-made tours", "سائق مرشد وجولات حسب الطلب", "Conductor-guía y circuitos a medida"]]);
defTaches("Transport scolaire et du personnel", [["Ramassage scolaire matin et soir", "Morning and evening school runs", "نقل مدرسي صباحا ومساء", "Transporte escolar de mañana y tarde"], ["Transport du personnel d'entreprises et de chantiers", "Staff transport for companies and work sites", "نقل مستخدمي الشركات والأوراش", "Transporte de personal de empresas y obras"], ["Véhicules assurés et chauffeurs expérimentés", "Insured vehicles and experienced drivers", "مركبات مؤمَّنة وسائقون ذوو خبرة", "Vehículos asegurados y conductores con experiencia"], ["Contrats mensuels ou annuels", "Monthly or yearly contracts", "عقود شهرية أو سنوية", "Contratos mensuales o anuales"]]);
defTaches("Transport de marchandises", [["Transport de marchandises par camion, en local et au national", "Truck freight, local and nationwide", "نقل البضائع بالشاحنات محليا ووطنيا", "Transporte de mercancías en camión, local y nacional"], ["Fourgons et camionnettes pour petits chargements", "Vans and light trucks for small loads", "عربات وشاحنات صغيرة للحمولات الخفيفة", "Furgonetas y camionetas para cargas pequeñas"], ["Chargement et déchargement avec manutentionnaires", "Loading and unloading with handlers", "الشحن والتفريغ مع عمال", "Carga y descarga con mozos"], ["Devis gratuit selon la distance et le volume", "Free quote based on distance and volume", "عرض سعر مجاني حسب المسافة والحجم", "Presupuesto gratuito según distancia y volumen"]]);
defTaches("Transport frigorifique", [["Camions frigorifiques pour produits frais et surgelés", "Refrigerated trucks for fresh and frozen goods", "شاحنات مبردة للمنتجات الطازجة والمجمدة", "Camiones frigoríficos para productos frescos y congelados"], ["Poisson, viande, fruits, légumes et produits laitiers", "Fish, meat, fruit, vegetables and dairy", "السمك واللحوم والفواكه والخضر ومنتجات الحليب", "Pescado, carne, fruta, verdura y lácteos"], ["Chaîne du froid respectée et température contrôlée", "Cold chain maintained and controlled temperature", "احترام سلسلة التبريد ودرجة حرارة مراقبة", "Cadena de frío respetada y temperatura controlada"], ["Livraison aux commerces, restaurants et hôtels", "Delivery to shops, restaurants and hotels", "التوصيل إلى المحلات والمطاعم والفنادق", "Entrega a comercios, restaurantes y hoteles"]]);
defTaches("Transport de matériaux et benne", [["Sable, gravier, ciment et briques", "Sand, gravel, cement and bricks", "الرمل والحصى والإسمنت والآجور", "Arena, grava, cemento y ladrillos"], ["Camions à benne basculante", "Tipper and dump trucks", "شاحنات القلاب", "Camiones volquete"], ["Évacuation des gravats et des déblais", "Rubble and spoil removal", "نقل الأتربة والأنقاض", "Retirada de escombros y tierras"], ["Livraison directe sur chantier", "Direct delivery to the work site", "التوصيل مباشرة إلى الورش", "Entrega directa en obra"]]);
defTaches("Transport international", [["Transport routier de marchandises vers l'Europe et à l'international", "International road freight to Europe and beyond", "نقل البضائع عبر الطرق نحو أوروبا ودوليا", "Transporte internacional de mercancías por carretera a Europa y otros destinos"], ["Chargements complets et groupage", "Full loads and groupage", "حمولات كاملة وتجميع", "Cargas completas y grupaje"], ["Documents de transport (CMR, TIR) et formalités douanières", "Transport documents (CMR, TIR) and customs formalities", "وثائق النقل (CMR وTIR) والإجراءات الجمركية", "Documentos de transporte (CMR, TIR) y trámites aduaneros"], ["Suivi du chargement jusqu'à la destination", "Load tracking to destination", "تتبع الحمولة إلى غاية الوجهة", "Seguimiento de la carga hasta el destino"]]);
defTaches("Transport exceptionnel et grutage", [["Convois exceptionnels et charges lourdes", "Abnormal loads and heavy cargo", "نقل استثنائي وحمولات ثقيلة", "Transportes especiales y cargas pesadas"], ["Grues mobiles et camions-grues", "Mobile cranes and crane trucks", "رافعات متنقلة وشاحنات برافعة", "Grúas móviles y camiones grúa"], ["Levage et mise en place de machines et de structures", "Lifting and positioning of machinery and structures", "الرفع وتثبيت الآلات والهياكل", "Elevación y colocación de maquinaria y estructuras"], ["Transport d'engins de chantier par porte-char", "Plant and machinery transport by low-loader", "نقل آليات الأشغال بواسطة شاحنة حاملة", "Transporte de maquinaria de obra en góndola"]]);
defTaches("Stockage et entrepôts", [["Location d'entrepôts et de box de stockage", "Warehouse and storage unit rental", "كراء المستودعات ومخازن التخزين", "Alquiler de naves y trasteros"], ["Stockage à court ou à long terme", "Short or long-term storage", "تخزين قصير أو طويل الأمد", "Almacenaje a corto o largo plazo"], ["Accès sécurisé, surveillance et assurance", "Secure access, surveillance and insurance", "ولوج آمن ومراقبة وتأمين", "Acceso seguro, vigilancia y seguro"], ["Gestion des stocks et préparation de commandes", "Stock management and order picking", "تدبير المخزون وتحضير الطلبيات", "Gestión de stock y preparación de pedidos"]]);
defTaches("Transit et dédouanement", [["Déclarations en douane à l'import et à l'export", "Customs declarations for import and export", "التصريحات الجمركية للاستيراد والتصدير", "Declaraciones de aduana de importación y exportación"], ["Opérations de transit au port et à la frontière", "Transit operations at the port and border", "عمليات العبور بالميناء والحدود", "Operaciones de tránsito en puerto y frontera"], ["Constitution des dossiers et des documents", "Preparation of files and documents", "إعداد الملفات والوثائق", "Preparación de expedientes y documentos"], ["Conseil sur les droits de douane et la réglementation", "Advice on duties and regulations", "استشارة حول الرسوم الجمركية والتنظيمات", "Asesoramiento sobre aranceles y normativa"]]);
defTaches("Colis et groupage international", [["Envoi de colis vers l'Europe et retour vers le Maroc", "Parcels to Europe and back to Morocco", "إرسال الطرود نحو أوروبا والعودة إلى المغرب", "Envío de paquetes a Europa y de vuelta a Marruecos"], ["Groupage de cartons et de colis pour les familles", "Groupage of boxes and parcels for families", "تجميع الصناديق والطرود للعائلات", "Grupaje de cajas y paquetes para familias"], ["Collecte à domicile et livraison à l'adresse", "Home pick-up and door delivery", "جمع الطرود من المنزل وتوصيلها إلى العنوان", "Recogida a domicilio y entrega en destino"], ["Départs réguliers et suivi du colis", "Regular departures and parcel tracking", "رحلات منتظمة وتتبع الطرد", "Salidas regulares y seguimiento del paquete"]]);
defTaches("Emballage et manutention", [["Emballage sécurisé des meubles, de l'électroménager et des objets fragiles", "Secure packing of furniture, appliances and fragile items", "تغليف آمن للأثاث والأجهزة والأغراض الهشة", "Embalaje seguro de muebles, electrodomésticos y objetos frágiles"], ["Démontage et remontage de meubles", "Furniture dismantling and reassembly", "فك الأثاث وتركيبه", "Desmontaje y montaje de muebles"], ["Chargement et déchargement par une équipe de manutentionnaires", "Loading and unloading by a team of handlers", "الشحن والتفريغ بفريق من العمال", "Carga y descarga por un equipo de mozos"], ["Fourniture de cartons, de films et de protections", "Supply of boxes, wrap and protection", "توفير الكرتون والأغلفة ومواد الحماية", "Suministro de cajas, film y protecciones"]]);
defTaches("Location de camions et engins", [["Location de camions, de fourgons et de camionnettes", "Truck, van and light-truck rental", "كراء الشاحنات والعربات", "Alquiler de camiones, furgones y camionetas"], ["Location de grues, de chariots élévateurs et d'engins de chantier", "Crane, forklift and construction machinery hire", "كراء الرافعات والرافعات الشوكية وآليات الأشغال", "Alquiler de grúas, carretillas elevadoras y maquinaria de obra"], ["À la journée, à la semaine ou au mois", "By the day, week or month", "باليوم أو الأسبوع أو الشهر", "Por día, semana o mes"], ["Avec ou sans chauffeur ou opérateur", "With or without driver or operator", "مع سائق أو مشغل أو بدونهما", "Con o sin conductor u operador"], ["Assurance et entretien inclus", "Insurance and maintenance included", "التأمين والصيانة مشمولان", "Seguro y mantenimiento incluidos"]]);
const optsLib = id => { const o = OPTS[id] || [id]; return o[idxLangue()] || o[0] || id; };
let optsCle = "", optsCoches = new Set();
function blocOptions() {
    const sous = $q("dep-souscat").value, c = $q("dep-categorie").value, cat = c ? cleCategorie(c) : "";
    const ids = OPTS_SOUS[norm(sous)] || (!sous && cat === CLE_ART ? OPTS_ART : []);
    const cle = cat + "|" + norm(sous);
    if (cle !== optsCle) { optsCle = cle; optsCoches = new Set(ids); }   // nouvelle sous-catégorie : tout est coché automatiquement
    if (!ids.length) return "";
    return `<fieldset class="dep-opts"><legend>${esc(t("opts_titre"))}</legend><p class="petit-info">${esc(t("opts_aide"))}</p><div class="dep-opts-liste">${ids.map(id => `<label class="dep-opt"><input type="checkbox" data-opt="${id}"${optsCoches.has(id) ? " checked" : ""}><span>${esc(optsLib(id))}</span></label>`).join("")}</div></fieldset>`;
}
(function () { const z = document.getElementById("dep-champs-dyn"); if (z) z.addEventListener("change", e => { const c = e.target.closest("[data-opt]"); if (!c) return; if (c.checked) optsCoches.add(c.dataset.opt); else optsCoches.delete(c.dataset.opt); }); })();

/* Dépôt : champs facultatifs selon la sous-catégorie */
function champsDepotActuels() { const c = $q("dep-categorie").value; return champsPour($q("dep-souscat").value, c ? cleCategorie(c) : ""); }
window.lireAttributsDepot = function () {
    const o = {};
    champsDepotActuels().forEach(f => { const el = $q("dyn-" + f[0]); if (el && el.value.trim()) o[f[0]] = f[4] === "n" ? Number(el.value) : el.value.trim(); });
    const cochees = [...document.querySelectorAll("#dep-champs-dyn [data-opt]:checked")].map(x => x.dataset.opt);
    const scs = [...document.querySelectorAll("#dep-souscat-multi [data-sc]:checked")].map(x => x.dataset.sc);
    if (scs.length > 1) o.sous_multi = scs;                                  // toutes les sous-catégories cochées
    if (SOUS_FORM.autreOn && SOUS_FORM.autreTxt.trim()) o.sous_autre = SOUS_FORM.autreTxt.trim();   // « Autres » précisé par l'annonceur
    if (cochees.length) o.options = cochees;   // prestations cochées : visibles par les clients sur la page de l'annonce
    return o;
};
function rendreChampsDepot() {
    const z = $q("dep-champs-dyn"); if (!z) return;
    const avant = window.lireAttributsDepot();
    z.innerHTML = champsDepotActuels().map(f => champHTML(f, "dyn-", "—")).join("") + blocOptions();
    Object.entries(avant).forEach(([k, v]) => { const el = $q("dyn-" + k); if (el) el.value = v; });
}
function majCatDepot() {
    const s = $q("dep-categorie"), v = s.value;
    s.innerHTML = `<option value="">${T("— Choisir —", "— Choose —", "— اختر —")}</option>` + CAT_ORDRE.map(([n, k]) => `<option value="${n}">${esc(CATS_AFFICHAGE[langueActuelle][k])}</option>`).join("");
    s.value = v;
}
["dep-categorie", "dep-souscat"].forEach(id => $q(id).addEventListener("change", rendreChampsDepot));
$q("form-deposer").addEventListener("reset", () => setTimeout(() => { optsCle = ""; SOUS_FORM.cochees.clear(); SOUS_FORM.autreOn = false; SOUS_FORM.autreTxt = ""; rendreChampsDepot(); majSousCatDepot(); }, 0));

/* Filtres dynamiques de la page d'accueil */
let FILT = {};
function rendreFiltres() {
    /* Filtres adaptés : affichés dans le panneau « Rechercher », une fois la catégorie (et la sous-catégorie) choisie */
    const z = $q("rv-champs"); if (!z) return;
    const cat = $q("rv-cat").value, sous = $q("rv-sous").value;
    if (!cat) { z.innerHTML = ""; return; }
    const ch = champsPour(sous, cat);
    z.innerHTML = `<div class="form-group"><label>${T("Prix (DH)", "Price (MAD)", "السعر (درهم)")}</label><span class="plage"><input type="number" min="0" placeholder="min" data-f="prix" data-b="min"><input type="number" min="0" placeholder="max" data-f="prix" data-b="max"></span></div>`
        + ch.map(f => champHTML(f, "flt-", T("Tous", "All", "الكل"))).join("");
    z.querySelectorAll("[data-f]").forEach(el => { const c = FILT[el.dataset.f]; if (c && c[el.dataset.b] !== undefined) el.value = c[el.dataset.b]; });
}
const plein = v => v !== undefined && v !== "";
function passeFiltres(a) {
    if ($q("recherche-bar").hidden) return true;   /* filtres actifs seulement quand « Rechercher » est ouvert */
    for (const [k, c] of Object.entries(FILT)) {
        const v = k === "prix" ? a.prix : (a.attributs || {})[k];
        if (plein(c.min) && !(v != null && Number(v) >= Number(c.min))) return false;
        if (plein(c.max) && !(v != null && Number(v) <= Number(c.max))) return false;
        if (plein(c.eq) && String(v) !== c.eq) return false;
        if (plein(c.has) && !nz(v).includes(nz(c.has))) return false;
    }
    return true;
}
const _fpc = filtrerParCategorie;
filtrerParCategorie = l => _fpc(l).filter(passeFiltres);
const _cc = choisirCategorie;
choisirCategorie = function (c, s) { _cc(c, s); };

/* ===== 8. Recherche : mots clés + ville, région, secteur, quartier ===== */
const adv = document.createElement("div");
adv.className = "recherche-avancee";
adv.innerHTML = `<select id="rv-cat"></select><select id="rv-sous"></select><div id="rv-champs" class="fd-grille rv-champs"></div><select id="rv-ville"></select><input id="rv-quartier" type="text" maxlength="60"><button type="button" id="rv-reset" class="btn btn-secondary"></button>`;
$q("recherche-bar").appendChild(adv);

/* Recherche : catégorie > sous-catégorie > filtres adaptés ; ville et quartier toujours disponibles (tout est facultatif) */
function majSousRecherche() {
    const cat = $q("rv-cat").value, sv = $q("rv-sous").value, s = $q("rv-sous"), subs = cat && cat !== "autres" ? (SOUS_CATS[cat] || []) : [];
    s.innerHTML = `<option value="">${T("Toutes les sous-catégories", "All subcategories", "كل الفئات الفرعية")}</option>` + (subs.length ? optionsSousCat(cat) : "");
    s.value = subs.some(x => x[0] === sv) ? sv : "";
    s.hidden = !subs.length;
}
adv.addEventListener("input", e => {
    const el = e.target;
    if (el.id === "rv-cat") { FILT = {}; $q("rv-sous").value = ""; majSousRecherche(); rendreFiltres(); }
    else if (el.id === "rv-sous") { FILT = {}; rendreFiltres(); }
    else if (el.closest && el.closest("[data-f]")) { const f = el.closest("[data-f]"); (FILT[f.dataset.f] = FILT[f.dataset.f] || {})[f.dataset.b] = f.value; }
    afficherAnnonces();
});
$q("rv-reset").addEventListener("click", () => {
    FILT = {}; $q("rv-cat").value = ""; $q("rv-ville").value = ""; $q("rv-quartier").value = "";
    majSousRecherche(); rendreFiltres(); afficherAnnonces();
});
function majRechercheAvancee() {
    const sc = $q("rv-cat").value, sv = $q("rv-ville").value;
    $q("rv-cat").innerHTML = `<option value="">${T("Toutes les catégories", "All categories", "كل الفئات")}</option>` + CAT_ORDRE.map(([n, k]) => `<option value="${k}">${esc(CATS_AFFICHAGE[langueActuelle][k])}</option>`).join("");
    $q("rv-cat").value = sc;
    majSousRecherche();
    remplirVilles($q("rv-ville")); $q("rv-ville").options[0].textContent = T("Toutes les villes", "All cities", "كل المدن"); $q("rv-ville").value = sv;
    $q("rv-quartier").placeholder = T("Quartier (facultatif)", "Neighbourhood (optional)", "الحي (اختياري)");
    $q("rv-reset").textContent = T("Effacer les filtres", "Clear filters", "مسح التصفية");
}
rechercher = function (liste) {
    const on = !$q("recherche-bar").hidden, g = id => on ? nz($q(id).value) : "";
    const ville = g("rv-ville"), quartier = g("rv-quartier");
    const cat = on ? $q("rv-cat").value : "", sous = on ? $q("rv-sous").value : "";
    const mots = nz(termeRecherche).split(/\s+/).filter(Boolean);
    return liste.filter(a => {
        if (cat && cleCategorie(a.categorie) !== cat) return false;
        if (sous && !aSousCat(a, sous)) return false;
        if (ville && nz(a.ville) !== ville) return false;
        if (quartier && !nz(a.quartier).includes(quartier)) return false;
        if (!mots.length) return true;
        const txt = nz([a.titre, a.description, a.ville, a.region, a.secteur, a.quartier, a.categorie, a.sousCategorie, Object.values(a.attributs || {}).join(" ")].join(" "));
        return mots.every(m => txt.includes(m));
    });
};

/* ===== 10. « Demander un service » : mots clés français / English / العربية / darija ===== */
const DICO_BRUT = [
 ["services","Bâtiment et travaux","plombier, plomberie, plumber, plumbing, sebbak, sabbak, electricien, electricite, electrician, kahraba, kahrabaji, macon, builder, construction, bennay, peintre, painter, sbagh, sabbagh, peinture, carreleur, zellij, menuisier, carpenter, nejjar, travaux, renovation, bricolage, سباك, سباكة, كهربائي, كهرباء, بناء, بنّاي, صباغ, صباغة, زليج, نجار, أشغال, ترميم"],
 ["services","Transport et déménagement","demenagement, demenageur, transport, moving, mover, taxi, livraison, delivery, hammal, chauffeur, driver, نقل, ترحيل, شاحنة, سائق, توصيل, حمّال, طاكسي"],
 ["services","Santé et beauté","coiffeur, coiffure, hairdresser, barber, hallaq, coiffeuse, beaute, beauty, maquillage, makeup, esthetique, massage, medecin, doctor, docteur, tbib, dentiste, dentist, infirmier, nurse, clinique, clinic, حلاق, حلاقة, كوافور, تجميل, مساج, طبيب, دكتور, طبيبة, أسنان, ممرض, عيادة"],
 ["services","Réparation","reparation, repair, reparateur, depannage, tsliyh, mecanicien, mechanic, garage, mikanisien, إصلاح, تصليح, ميكانيكي, كراج, صيانة, تصليح هاتف, تصليح سيارة"],
 ["services","Événements","mariage, wedding, fete, party, traiteur, catering, photographe, photographer, negafa, animation, عرس, زفاف, حفل, حفلات, مناسبة, نكافة, مصور, تصوير, متعهد حفلات, تنشيط"],
 ["services","Offres d'emploi","emploi, job, jobs, work, travail, recrutement, hiring, vacancy, khedma, offre d'emploi, شغل, عمل, خدمة, وظيفة, توظيف, مطلوب"],
 ["services","Demandes d'emploi","cherche emploi, cherche travail, demande d'emploi, job seeker, looking for job, kanqlb 3la khedma, chomeur, كنقلب على خدمة, نبحث عن عمل, أبحث عن عمل, طالب عمل, عاطل"],
 ["services","Stages","stage, stages, internship, intern, stagiaire, تدريب, تداريب, متدرب"],
 ["services","Freelance","freelance, freelancer, independant, graphiste, designer, developpeur, developer, عمل حر, مستقل, مصمم, مبرمج"],
 ["commerce","Voitures","voiture, voitures, car, cars, auto, automobile, tomobil, tonobil, سيارة, سيارات, طوموبيل, أوتو"],
 ["commerce","Motos","moto, motos, motorbike, scooter, motorcycle, motor, دراجة نارية, دراجات نارية, موطور, سكوتر"],
 ["commerce","Camions et utilitaires","camion, camionnette, utilitaire, truck, van, شاحنة, كاميون, سيارة نفعية"],
 ["commerce","Pièces et accessoires","pieces detachees, spare parts, pneu, tyre, tire, قطع غيار, عجلة, إطار"],
 ["commerce","Vélos","velo, velos, bike, bicycle, bicyclette, دراجة, دراجة هوائية, بسكليت"],
 ["commerce","Téléphones","telephone, telephones, phone, iphone, samsung, huawei, smartphone, mobile, portable, tilifoun, tilifon, هاتف, هواتف, تيليفون, موبايل, جوال, آيفون, سامسونغ"],
 ["commerce","Ordinateurs","ordinateur, ordinateurs, ordi, pc, laptop, computer, macbook, حاسوب, كمبيوتر, لابتوب, ماك"],
 ["commerce","Tablettes","tablette, tablet, ipad, لوح, لوحة إلكترونية, جهاز لوحي, آيباد"],
 ["commerce","Mode et vêtements","vetement, vetements, habits, clothes, fashion, robe, chaussures, shoes, djellaba, caftan, hwayej, ملابس, لباس, حوايج, جلابة, قفطان, أحذية, فستان"],
 ["commerce","Maison et meubles","meuble, meubles, furniture, canape, sofa, decoration, salon, أثاث, كنبة, ديكور, صالون, مفروشات"],
 ["commerce","Électroménager","electromenager, frigo, refrigerateur, machine a laver, washing machine, fridge, television, tele, كهرومنزلي, ثلاجة, غسالة, تلفاز, تلفزيون"],
 ["commerce","Alimentation","alimentation, food, nourriture, epicerie, grocery, makla, غذاء, مواد غذائية, بقالة, أكل"],
 ["commerce","Artisanat","artisanat, crafts, handmade, tapis, carpet, poterie, صناعة تقليدية, حرف, زربية, خزف, صناعة يدوية"],
 ["commerce","Accessoires","accessoire, accessoires, coque, chargeur, charger, casque, headphones, إكسسوار, إكسسوارات, غطاء, شاحن, سماعات"],
 ["infos pratiques","","pharmacie, pharmacy, train, trains, meteo, weather, priere, prayer, police, urgence, emergency, صيدلية, صيدليات, قطار, قطارات, طقس, صلاة, أوقات الصلاة, شرطة, استعجال, طوارئ"]
];
/* Nouvelles entrées, ciblées métier par métier ; la catégorie est déduite de la sous-catégorie (voir GROUPES) */
const DICO_NOUV = [
 ["artisans","Plombier","plombier, plomberie, plumber, plumbing, sebbak, sabbak, fuite, chauffe eau, سباك, سباكة, تسرب, سخان"],
 ["artisans","Électricien","electricien, electricite, electrician, kahraba, kahrabaji, installation electrique, كهربائي, كهرباء, تمديدات كهربائية"],
 ["artisans","Maçon","macon, maconnerie, mason, builder, bennay, construction, gros oeuvre, بناء, بنّاي, بناي, مقاول"],
 ["artisans","Peintre","peintre, peinture, painter, painting, sbagh, sabbagh, صباغ, صباغة, دهان"],
 ["artisans","Carreleur et zellige","carreleur, carrelage, tiler, zellij, zellige, zlij, مبلط, تبليط, زليج"],
 ["artisans","Menuisier","menuisier, menuiserie, carpenter, nejjar, najjar, bois, placard, نجار, نجارة, خشب"],
 ["artisans","Soudeur et ferronnier","soudeur, soudure, ferronnier, ferronnerie, welder, hdad, hddad, portail, حداد, حدادة, لحام"],
 ["artisans","Plâtrier","platrier, platre, staff, plasterer, gypse, plafond, jebs, jebbas, جبس, جباس, جص"],
 ["artisans","Mécanicien","mecanicien, mechanic, garage, mikanisien, moteur, vidange, panne voiture, ميكانيكي, كراج, محرك, ميكانيك"],
 ["artisans","Climatisation et froid","climatisation, clim, climatiseur, air conditioning, frigoriste, froid, refrigeration, تكييف, مكيف, تبريد"],
 ["artisans","Serrurier","serrurier, serrure, locksmith, cle, cles, porte bloquee, قفال, قفل, مفتاح"],
 ["artisans","Vitrier et aluminium","vitrier, vitre, vitrage, glazier, aluminium, alu, fenetre, baie vitree, زجاج, ألمنيوم, نافذة, شباك"],
 ["artisans","Couturier et tailleur","couturier, couturiere, tailleur, couture, tailor, sewing, retouche, khayat, خياط, خياطة, تفصيل"],
 ["artisans","Coiffure et beauté","coiffeur, coiffeuse, coiffure, hairdresser, barber, hallaq, beaute, beauty, maquillage, makeup, esthetique, massage, hammam, حلاق, حلاقة, كوافور, تجميل, مساج, حمام"],
 ["artisans","Ménage et nettoyage","menage, nettoyage, femme de menage, cleaning, cleaner, maid, nadafa, entretien maison, تنظيف, خادمة, عاملة نظافة, نظافة, خدمة المنازل"],
 ["artisans","Jardinage","jardinage, jardinier, jardin, gardening, gardener, pelouse, espaces verts, بستنة, بستاني, حديقة"],
 ["artisans","Réparation électroménager","electromenager, frigo, refrigerateur, machine a laver, lave linge, washing machine, four, television, tele, ثلاجة, غسالة, تلفاز, تلفزيون, فرن, تصليح الأجهزة"],
 ["artisans","Réparation téléphone et informatique","reparation telephone, repair phone, phone repair, ecran casse, reparation pc, depannage informatique, ordinateur en panne, tsliyh telephone, تصليح هاتف, إصلاح هاتف, تصليح حاسوب, إصلاح حاسوب, شاشة مكسورة"],
 ["artisans","Artisanat traditionnel","artisanat, crafts, handmade, tapis, carpet, poterie, cuir, maroquinerie, cuivre, صناعة تقليدية, حرف, زربية, خزف, جلد, نحاس"],
 ["artisans","Traiteur et fêtes","mariage, wedding, fete, fetes, party, traiteur, catering, negafa, animation, location salle, عرس, زفاف, حفل, حفلات, مناسبة, نكافة, متعهد حفلات, تنشيط"],
 ["artisans","Photographe","photographe, photographer, photo, video, videaste, tournage, مصور, تصوير, فيديو"],
 ["artisans","Transport et déménagement","demenagement, demenageur, transport, moving, mover, hammal, camion de demenagement, نقل, ترحيل, شاحنة, حمال, نقل الأثاث"],
 ["artisans","Taxi et chauffeur","taxi, chauffeur, driver, vtc, transport de personnes, grand taxi, petit taxi, طاكسي, سائق, نقل الأشخاص"],
 ["artisans","Location de voitures","location voiture, location de voiture, car rental, rent a car, louer voiture, كراء السيارات, كراء سيارة, رونت كار"],
 ["artisans","Livraison","livraison, livreur, delivery, courrier, coursier, colis, توصيل, موصل, طرود, ساعي"],
 ["artisans","Navettes aéroport et port","navette, navettes, shuttle, transfert aeroport, airport transfer, aeroport, airport, aroui, beni ansar, ferry, مطار, ميناء, بني انصار, نقل المسافرين"],
 ["artisans","Transport touristique et excursions","transport touristique, excursion, excursions, tourist transport, minibus, autocar, circuit touristique, نقل سياحي, رحلات, ميني بوس, حافلة سياحية"],
 ["artisans","Transport scolaire et du personnel","transport scolaire, ramassage scolaire, transport du personnel, ramassage personnel, school bus, staff transport, نقل مدرسي, نقل المستخدمين, نقل العمال"],
 ["artisans","Transport de marchandises","transport de marchandises, transport marchandises, fret, freight, cargo, transporteur, camion de transport, نقل البضائع, نقل السلع, ناقل"],
 ["artisans","Transport frigorifique","transport frigorifique, camion frigorifique, refrigerated truck, cold chain, chaine du froid, شاحنة مبردة, نقل مبرد"],
 ["artisans","Transport de matériaux et benne","benne, camion benne, sable, gravier, gravats, tipper, dump truck, transport de materiaux, شاحنة القلاب, رمل, حصى, نقل مواد البناء"],
 ["artisans","Transport international","transport international, transport europe, international freight, tir, cmr, نقل دولي, نقل أوروبا"],
 ["artisans","Transport exceptionnel et grutage","grue, grutage, camion grue, levage, convoi exceptionnel, crane, heavy haulage, porte char, رافعة, رافعات, نقل استثنائي, رفع"],
 ["artisans","Stockage et entrepôts","stockage, entrepot, entrepots, depot, garde meuble, box de stockage, warehouse, storage, مستودع, تخزين, مخزن"],
 ["artisans","Transit et dédouanement","transit, transitaire, dedouanement, douane, customs, clearing, freight forwarder, عبور, تخليص جمركي, جمارك, مخلص"],
 ["artisans","Colis et groupage international","groupage, envoi colis, colis europe, colis mre, parcel, parcels, طرود, تجميع, شحن طرود, إرسال طرود"],
 ["artisans","Emballage et manutention","emballage, manutention, manutentionnaire, packing, handling, demontage meubles, تغليف, عتالة, تفريغ, شحن وتفريغ"],
 ["artisans","Location de camions et engins","location camion, location de camion, location engin, location grue, location fourgon, truck rental, van rental, كراء شاحنة, كراء الشاحنات, كراء آليات, كراء رافعة"]
];
/* On garde seulement les entrées des sous-catégories encore proposées */
const DICO = DICO_BRUT.filter(e => e[0] !== "services").concat(DICO_NOUV).map(([c, sc, k]) => {
    const g = c === "infos pratiques" ? null : (sc ? SOUS_GROUPE[norm(sc)] : null);
    const proposee = g && (!sc || g.sections.some(x => x.subs.includes(sc)));
    return { c: c === "infos pratiques" ? c : (proposee ? g.cle : null), s: sc, k: k.split(",").map(x => dz(x)).filter(x => x.length > 1) };
}).filter(e => e.c);
function trouverService(q) {
    const h = dz(q), toks = h.split(" "); let best = null;
    DICO.forEach(e => e.k.forEach(k => {
        const ar = /[\u0600-\u06FF]/.test(k), multi = k.includes(" ");
        const ok = multi || ar ? h.includes(k) : (k.length <= 4 ? toks.includes(k) : toks.some(t => t.startsWith(k)));
        if (ok && (!best || k.length > best.n)) best = { c: e.c, s: e.s, n: k.length };
    }));
    return best;
}
function toast(msg) {
    let z = $q("toast"); if (!z) { z = document.createElement("div"); z.id = "toast"; document.body.appendChild(z); }
    z.textContent = msg; z.classList.add("on"); clearTimeout(z._t); z._t = setTimeout(() => z.classList.remove("on"), 4000);
}
const dlg = document.createElement("dialog");
dlg.id = "modal-demande";
dlg.innerHTML = `<div class="modal-content"><span class="close-btn" onclick="fermerModal('modal-demande')">&times;</span><h3 id="dm-titre"></h3><p class="petit-info" id="dm-aide"></p>
<form id="form-demande"><div class="form-group"><input type="text" id="dm-q" maxlength="100" autocomplete="off" required></div><button type="submit" class="btn" id="dm-ok"></button></form>
<div class="dm-exemples" id="dm-ex"></div></div>`;
document.body.appendChild(dlg);
function majDemande() {
    $q("dm-titre").textContent = T("🙋 Demander un service", "🙋 Request a service", "🙋 اطلب خدمة");
    $q("dm-aide").textContent = T("Écrivez ce que vous cherchez, dans votre langue (français, English, العربية, darija).", "Type what you need in your own language (French, English, Arabic, Darija).", "اكتب ما تبحث عنه بلغتك (الفرنسية، الإنجليزية، العربية، الدارجة).");
    $q("dm-q").placeholder = T("ex : plombier, kra dar, إصلاح هاتف…", "e.g. plumber, flat to rent, phone repair…", "مثال: سباك، كراء دار، إصلاح هاتف…");
    $q("dm-ok").textContent = T("Chercher", "Search", "بحث");
    $q("dm-ex").innerHTML = ["plombier", "kra dar", "dros", "phone repair", "سباك", "kanqlb 3la khedma"].map(x => `<button type="button" class="puce">${x}</button>`).join("");
}
dlg.addEventListener("click", e => { const p = e.target.closest(".puce"); if (p) { $q("dm-q").value = p.textContent; $q("form-demande").requestSubmit(); } });
const _bd = $q("btn-demander"); if (_bd) _bd.addEventListener("click", () => { majDemande(); $q("dm-q").value = ""; dlg.showModal(); $q("dm-q").focus(); });
$q("form-demande").addEventListener("submit", e => {
    e.preventDefault();
    const q = $q("dm-q").value.trim(); if (!q) return;
    const r = trouverService(q); dlg.close();
    FILT = {}; $q("champ-recherche").value = ""; termeRecherche = "";
    if (r) {
        choisirCategorie(r.c, r.s || undefined);
        toast(T("Résultats pour « ", "Results for “", "نتائج «") + q + T(" » ? ", "” ? ", "» → ") + CATS_AFFICHAGE[langueActuelle][r.c] + (r.s ? " › " + nomSousCat(r.c, r.s) : ""));
    } else {
        choisirCategorie("toutes");
        $q("champ-recherche").value = q; $q("champ-recherche").dispatchEvent(new Event("input"));
        toast(T("Aucune catégorie évidente : recherche par mot clé.", "No obvious category: keyword search.", "لا توجد فئة واضحة: بحث بالكلمات المفتاحية."));
    }
    $q("grille-annonces").scrollIntoView({ behavior: "smooth", block: "start" });
});

/* ===== 7. Numéro de téléphone marocain valide ===== */
const telOK = v => /^(?:\+212|00212|0)[5-7]\d{8}$/.test(String(v).replace(/[\s.\-()]/g, ""));
const _e1 = etape1Valide;
etape1Valide = function () {
    if (!_e1()) return false;
    const el = $q("dep-telephone");
    if (!telOK(el.value)) {
        el.classList.add("invalide"); el.focus();
        alert(T("Numéro invalide. Exemple : 06 12 34 56 78 ou +212 6 12 34 56 78.", "Invalid number. Example: 06 12 34 56 78 or +212 6 12 34 56 78.", "رقم غير صالح. مثال: 06 12 34 56 78 أو +212 6 12 34 56 78."));
        return false;
    }
    return true;
};

/* ===== 6. Contact masqué : affiché seulement après clic ===== */
function detailsExtra(a) {
    const L = [[T("Quartier", "Neighbourhood", "الحي"), a.quartier], [T("Région", "Region", "الجهة"), a.region], [T("Secteur", "Sector", "القطاع"), a.secteur]];
    Object.entries(a.attributs || {}).forEach(([k, v]) => { const f = ALLF[k]; if (f) L.push([lib(f), optLib(f, v)]); });
    const l = L.filter(x => x[1]);
    const ids = Array.isArray((a.attributs || {}).options) ? a.attributs.options.filter(id => OPTS[id]) : [];
    const prest = ids.length ? `<div class="det-opts"><strong>${esc(t("opts_det"))} :</strong><ul class="det-opts-liste">${ids.map(id => `<li>✔ ${esc(optsLib(id))}</li>`).join("")}</ul></div>` : "";
    return (l.length ? `<ul class="det-extra">${l.map(([n, v]) => `<li><strong>${esc(n)} :</strong> ${esc(v)}</li>`).join("")}</ul>` : "") + prest;
}
const _det = afficherDetailAnnonce;
afficherDetailAnnonce = function (a, relance) {
    _det(a, relance);
    const art = document.querySelector("#contenu-page-detail .detail-article"); if (!art) return;
    art.querySelectorAll(".detail-contact").forEach(x => x.remove());
    art.insertAdjacentHTML("beforeend", detailsExtra(a) + `<div class="detail-contact contact-cache"><button type="button" class="btn" id="btn-voir-contact">📞 ${T("Contacter", "Contact", "تواصل")}</button><div id="zone-contact"></div></div>`);
    const montrer = tel => {
        $q("btn-voir-contact").hidden = true;
        $q("zone-contact").innerHTML = `<p><strong>${t("lbl_contact")} :</strong> ${esc(tel)}</p><a class="btn btn-tel" href="tel:+${lienTel(tel)}">📞 ${t("btn_appeler")}</a> <a class="btn btn-wa" href="https://wa.me/${lienTel(tel)}" target="_blank" rel="noopener">💬 WhatsApp</a>`;
    };
    if (a._tel) return montrer(a._tel);
    $q("btn-voir-contact").onclick = async () => {
        let tel = a.telephone || "";
        if (!tel && typeof sb !== "undefined") {
            let { data, error } = await sb.rpc("obtenir_contact", { p_id: a.id });
            if (error && /obtenir_contact|function/i.test(error.message || "")) {   // migration non appliquée (test) : lecture directe
                const r = await sb.from("annonces").select("telephone").eq("id", a.id).maybeSingle();
                if (r.data) { tel = r.data.telephone || ""; error = null; }
            }
            if (error) return alert(T("Contact indisponible pour le moment. Réessayez plus tard.", "Contact unavailable right now. Try again later.", "الاتصال غير متاح حاليا. حاول لاحقا."));
            if (!tel) tel = data || tel;
        }
        if (!tel) return alert(T("Aucun numéro renseigné.", "No number provided.", "لم يتم إدخال أي رقم."));
        a._tel = tel; montrer(tel);
    };
};

/* ===== 2. Appareil photo ===== */
const zoneMed = $q("dep-drop"), cam = document.createElement("input");
cam.type = "file"; cam.accept = "image/*"; cam.setAttribute("capture", "environment"); cam.hidden = true;
const bCam = document.createElement("button");
bCam.type = "button"; bCam.className = "btn btn-camera";
zoneMed.insertAdjacentElement("afterend", bCam); bCam.after(cam);
bCam.onclick = () => cam.click();
cam.onchange = () => {
    if (!cam.files.length) return;
    const dt = new DataTransfer(); [...cam.files].forEach(f => dt.items.add(f));
    const inp = $q("dep-fichiers"); inp.files = dt.files; inp.dispatchEvent(new Event("change")); cam.value = "";
};

/* ===== 4. Application installable (PWA) ===== */
let invite = window.__invite || null;
const btnInst = $q("btn-installer"), ios = /iphone|ipad|ipod/i.test(navigator.userAgent), autonome = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
document.addEventListener("invite-prete", () => { invite = window.__invite; });
addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = window.__invite = e; });
addEventListener("appinstalled", () => { invite = window.__invite = null; btnInst.hidden = true; });
if (!autonome) btnInst.hidden = false;
btnInst.addEventListener("click", async () => {
    invite = invite || window.__invite;
    /* L'invitation du navigateur peut arriver quelques instants après le chargement : on l'attend jusqu'à 3 s avant d'afficher l'aide */
    if (!invite && !ios) {
        await new Promise(fin => { const ok = () => fin(); document.addEventListener("invite-prete", ok, { once: true }); setTimeout(ok, 3000); });
        invite = window.__invite || invite;
    }
    if (invite) {
        try {
            invite.prompt();
            const choix = await invite.userChoice;
            invite = window.__invite = null;          /* l'invite ne sert qu'une fois */
            if (choix && choix.outcome === "accepted") btnInst.hidden = true;
        } catch (err) { invite = window.__invite = null; }
        return;
    }
    alert(ios
        ? T("Sur iPhone : ouvrez le site dans Safari, touchez « Partager » puis « Sur l'écran d'accueil ».", "On iPhone: open the site in Safari, tap “Share” then “Add to Home Screen”.", "على آيفون: افتح الموقع في Safari ثم اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».")
        : T("Ouvrez le menu du navigateur (⋮ ou l'icône d'installation de la barre d'adresse), puis « Installer l'application » ou « Ajouter à l'écran d'accueil ». Si vous êtes dans Facebook ou Instagram, ouvrez d'abord le site dans Chrome.", "Open the browser menu (⋮ or the install icon in the address bar), then “Install app” or “Add to Home screen”. If you are inside Facebook or Instagram, open the site in Chrome first.", "افتح قائمة المتصفح (⋮ أو أيقونة التثبيت في شريط العنوان) ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». إذا كنت داخل فيسبوك أو إنستغرام فافتح الموقع أولاً في Chrome."));
});
if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});

/* ===== Changement de langue ===== */
function majExt() {
    majCatDepot(); majSousCatDepot(); rendreChampsDepot(); rendreFiltres(); majRechercheAvancee(); majDemande();
    bCam.textContent = T("📷 Prendre une photo (7 max)", "📷 Take a photo (7 max)", "📷 التقاط صورة (7 كحد أقصى)");
}
const _cl = changerLangue;
changerLangue = function (l) { _cl(l); majExt(); };
changerLangue(langueActuelle);
})();

/* ===== Sélecteur de langue : 🌐 (noms complets) + abréviations Fr/En/Ar ===== */
(function () {
    const globe = document.getElementById("lang-globe"), menu = document.getElementById("lang-menu");
    if (!globe || !menu) return;
    const fermer = () => { menu.hidden = true; globe.setAttribute("aria-expanded", "false"); };
    const marquer = () => document.querySelectorAll("#lang-bar [data-lang]").forEach(b => b.classList.toggle("actif", b.dataset.lang === langueActuelle));
    globe.addEventListener("click", e => { e.stopPropagation(); const ouvrir = menu.hidden; menu.hidden = !ouvrir; globe.setAttribute("aria-expanded", String(ouvrir)); });
    document.addEventListener("click", e => { if (!e.target.closest("#lang-bar")) fermer(); else if (e.target.closest("#lang-menu button")) fermer(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") fermer(); });
    /* Téléphone : un clic sur l'abréviation de la langue active ouvre/ferme la liste des langues */
    const abbr = document.querySelector("#lang-bar .lang-abbr");
    if (abbr) abbr.addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b || !b.classList.contains("actif")) return;
        e.stopPropagation();
        const ouvrir = menu.hidden; menu.hidden = !ouvrir; globe.setAttribute("aria-expanded", String(ouvrir));
    }, true);
    const _prec = changerLangue;
    changerLangue = function (l) { _prec(l); marquer(); };
    marquer();
})();


/* ===== Menu ☰ : Qui sommes-nous, Nous contacter, Installer, Confidentialité ===== */
const TEXTES_SITE = {
    apropos: {
        fr: { t: "🏙️ Qui sommes-nous", s: [
            [null, "NadorPro est le portail local de Nador et de sa région : un seul endroit pour trouver un service, publier ou consulter une annonce, faire connaître une activité et repérer les opportunités près de chez soi."],
            ["Ce que vous y trouvez", "Des annonces classées par catégories (Techniciens & Artisans, Transport & logistique, Produits & matériels, Autres), une bande Flash pour les nouvelles du moment, et, dans « Infos pratiques » du menu, des informations du quotidien : horaires de prière, météo, trains, pharmacies de garde et numéros utiles."],
            ["Notre mission", "Rapprocher les habitants, les professionnels et les commerçants de la région, simplement et dans le respect de chacun."],
            ["Nos engagements", "Un site simple, en français, en anglais, en arabe et en espagnol, utilisable sur téléphone et installable comme une application ; des annonces publiées dans le respect des lois et des personnes ; une protection sérieuse de vos données personnelles."],
            ["Une question, une suggestion ?", "Écrivez-nous via « Nous contacter » dans le menu."]
        ] },
        en: { t: "🏙️ About us", s: [
            [null, "NadorPro is the local portal for Nador and its region: one place to find a service, post or browse ads, promote your business and spot opportunities near you."],
            ["What you will find", "Ads sorted by category (Technicians & Artisans, Transport & logistics, Products & equipment, Other), a Flash band for the latest news, and, under “Useful info” in the menu, everyday information: prayer times, weather, trains, on-duty pharmacies and useful numbers."],
            ["Our mission", "To bring the residents, professionals and shopkeepers of the region closer together, simply and with respect for everyone."],
            ["Our commitments", "A simple site in French, English, Arabic and Spanish that works on your phone and can be installed like an app; ads published in line with the law and with respect for people; serious protection of your personal data."],
            ["A question or a suggestion?", "Write to us through “Contact us” in the menu."]
        ] },
        ar: { t: "🏙️ من نحن", s: [
            [null, "NadorPro هو البوابة المحلية للناظور وجهتها: مكان واحد للعثور على خدمة، ونشر الإعلانات أو تصفحها، والتعريف بنشاطك، واكتشاف الفرص القريبة منك."],
            ["ما ستجده هنا", "إعلانات مصنفة (تقنيون وحرفيون، نقل ولوجستيك، منتجات ومعدات، أخرى)، وشريط «فلاش» لأخبار اللحظة، وفي «معلومات مفيدة» بالقائمة معلومات يومية: أوقات الصلاة والطقس والقطارات والصيدليات المناوبة وأرقام مفيدة."],
            ["رسالتنا", "تقريب سكان الجهة ومهنييها وتجارها من بعضهم، ببساطة وباحترام الجميع."],
            ["التزاماتنا", "موقع بسيط بالفرنسية والإنجليزية والعربية، يعمل على الهاتف ويمكن تثبيته كتطبيق؛ وإعلانات تُنشر في احترام القانون والأشخاص؛ وحماية جدية لبياناتك الشخصية."],
            ["سؤال أو اقتراح؟", "راسلنا عبر «اتصل بنا» في القائمة."]
        ] }
    },
    legal: {
        fr: { t: "⚖️ Politique de confidentialité", s: [
            [null, "La présente politique de confidentialité définit et informe les utilisateurs de la manière dont la plateforme NadorPro utilise et protège les informations transmises lors de votre navigation et de l'utilisation de nos services."],
            ["1. Données collectées", "Dans le cadre de la publication, de la recherche et de la consultation des annonces et services sur NadorPro, nous sommes amenés à collecter les informations suivantes :"],
            [null, "Informations de compte : nom, prénom, adresse e-mail, numéro de téléphone, ville ou secteur géographique, et mot de passe sécurisé."],
            [null, "Contenu des annonces : intitulé du service, descriptions, photographies, localisation du bien ou de la prestation, tarifs et préférences de contact."],
            [null, "Communications : messages échangés entre les utilisateurs de la plateforme via nos formulaires ou notre messagerie interne."],
            [null, "Données de paiement : pour les options payantes d'affichage ou de mise en avant d'annonces, les transactions sont traitées par des prestataires de paiement sécurisés et agréés. NadorPro ne conserve aucune donnée bancaire sur ses serveurs."],
            [null, "Données techniques : adresse IP, type de navigateur, appareil utilisé et données de navigation nécessaires au bon fonctionnement du site."],
            ["2. Finalités du traitement", "Les données collectées sur NadorPro sont utilisées exclusivement pour :"],
            [null, "Mettre en ligne, gérer et modérer vos annonces et offres de services."],
            [null, "Faciliter la mise en relation directe entre les prestataires de services et leurs clients."],
            [null, "Prévenir la fraude, lutter contre les fausses annonces et garantir la sécurité de l'ensemble des utilisateurs."],
            [null, "Envoyer les notifications relatives à votre compte (confirmations, alertes d'annonces, messages)."],
            [null, "Mesurer la fréquentation du site et optimiser l'expérience utilisateur."],
            ["3. Partage et destinataires des données", "Vos informations personnelles ne sont ni vendues, ni louées, ni cédées à des tiers. Elles sont uniquement partagées dans les situations suivantes :"],
            [null, "Informations publiques : les coordonnées que vous choisissez délibérément de rendre publiques sur vos annonces (numéro de téléphone, nom commercial, ville) sont accessibles aux visiteurs du site."],
            [null, "Prestataires techniques : les sous-traitants techniques (hébergement web, solutions de paiement) interviennent uniquement dans la limite nécessaire à la fourniture du service."],
            [null, "Obligations légales : sur réquisition légale des autorités administratives ou judiciaires compétentes."],
            ["4. Durée de conservation des données", ""],
            [null, "Comptes utilisateurs : les données sont conservées pendant toute la durée d'activité de votre compte, puis supprimées ou anonymisées après 3 ans d'inactivité continue."],
            [null, "Annonces publiées : les informations relatives à une annonce sont conservées pendant la durée de sa publication, puis archivées conformément aux durées légales applicables."],
            [null, "Données de facturation : les justificatifs de paiement des options payantes sont conservés conformément aux obligations comptables en vigueur."],
            ["5. Sécurité des données", "NadorPro met en œuvre des mesures de sécurité techniques et organisationnelles appropriées (chiffrement des données via certificat SSL/HTTPS, mots de passe hashés, accès restreint aux bases de données) afin de protéger vos données personnelles contre tout accès non autorisé, altération, divulgation ou destruction."],
            ["6. Gestion des cookies", "Le site NadorPro utilise des cookies essentiels au fonctionnement de la plateforme (maintien de session, sécurité) ainsi que des cookies de mesure d'audience anonymes. Vous pouvez à tout moment configurer votre navigateur pour refuser ou désactiver les cookies, bien que cela puisse restreindre l'accès à certaines fonctionnalités du site."],
            ["7. Modifications de la politique", "NadorPro se réserve le droit de modifier ou de mettre à jour la présente politique de confidentialité à tout moment afin de refléter les évolutions techniques ou légales. Toute mise à jour sera directement publiée sur cette page avec sa date d'effet."],
            ["maj", "Dernière mise à jour : 28 octobre 2026"]
        ] },
        en: { t: "⚖️ Privacy policy", s: [
            [null, "This privacy policy explains how the NadorPro platform uses and protects the information sent while you browse and use our services."],
            ["1. Data collected", "When you post, search or view ads and services on NadorPro, we may collect the following information:"],
            [null, "Account information: first and last name, e-mail address, phone number, city or area, and a secure password."],
            [null, "Ad content: service title, descriptions, photos, location of the item or service, prices and contact preferences."],
            [null, "Communications: messages exchanged between platform users through our forms or internal messaging."],
            [null, "Payment data: for paid display or promotion options, transactions are handled by secure, approved payment providers. NadorPro stores no banking data on its servers."],
            [null, "Technical data: IP address, browser type, device used and browsing data needed for the site to work properly."],
            ["2. Purposes of processing", "Data collected on NadorPro is used exclusively to:"],
            [null, "Publish, manage and moderate your ads and service offers."],
            [null, "Make it easy for service providers and their customers to get in touch directly."],
            [null, "Prevent fraud, fight fake ads and keep all users safe."],
            [null, "Send notifications about your account (confirmations, ad alerts, messages)."],
            [null, "Measure site traffic and improve the user experience."],
            ["3. Sharing and recipients", "Your personal information is never sold, rented or handed over to third parties. It is shared only in the following cases:"],
            [null, "Public information: the contact details you deliberately choose to make public in your ads (phone number, business name, city) are visible to visitors."],
            [null, "Technical providers: technical subcontractors (web hosting, payment solutions) act only as far as needed to provide the service."],
            [null, "Legal obligations: upon lawful request by the competent administrative or judicial authorities."],
            ["4. Data retention", ""],
            [null, "User accounts: data is kept for as long as your account is active, then deleted or anonymised after 3 years of continuous inactivity."],
            [null, "Published ads: ad information is kept while the ad is online, then archived in line with applicable legal periods."],
            [null, "Billing data: proof of payment for paid options is kept in accordance with current accounting obligations."],
            ["5. Data security", "NadorPro applies appropriate technical and organisational security measures (data encryption via SSL/HTTPS certificate, hashed passwords, restricted access to databases) to protect your personal data against unauthorised access, alteration, disclosure or destruction."],
            ["6. Cookies", "NadorPro uses cookies that are essential to the platform (session, security) as well as anonymous audience-measurement cookies. You can set your browser at any time to refuse or disable cookies, although this may limit access to some features."],
            ["7. Changes to this policy", "NadorPro reserves the right to change or update this privacy policy at any time to reflect technical or legal developments. Any update will be published on this page with its effective date."],
            ["maj", "Last updated: 28 October 2026"]
        ] },
        ar: { t: "⚖️ سياسة الخصوصية", s: [
            [null, "تحدد سياسة الخصوصية هذه للمستخدمين كيفية استعمال منصة NadorPro وحمايتها للمعلومات المرسلة أثناء تصفحكم واستعمالكم لخدماتنا."],
            ["1. المعطيات المجمّعة", "في إطار نشر الإعلانات والخدمات والبحث فيها وتصفحها على NadorPro، قد نجمع المعلومات التالية:"],
            [null, "معلومات الحساب: الاسم الشخصي والعائلي، البريد الإلكتروني، رقم الهاتف، المدينة أو المنطقة، وكلمة مرور آمنة."],
            [null, "محتوى الإعلانات: عنوان الخدمة، الوصف، الصور، موقع الملك أو الخدمة، الأسعار وتفضيلات التواصل."],
            [null, "المراسلات: الرسائل المتبادلة بين مستعملي المنصة عبر نماذجنا أو مراسلتنا الداخلية."],
            [null, "بيانات الأداء: بالنسبة للخيارات المدفوعة لعرض الإعلانات أو إبرازها، تعالج المعاملات عبر مزودي دفع آمنين ومعتمدين. لا يحتفظ NadorPro بأي معطيات بنكية على خوادمه."],
            [null, "المعطيات التقنية: عنوان IP ونوع المتصفح والجهاز المستعمل وبيانات التصفح اللازمة لحسن سير الموقع."],
            ["2. أغراض المعالجة", "تُستعمل المعطيات المجمّعة على NadorPro حصرا من أجل:"],
            [null, "نشر إعلاناتك وعروض خدماتك وتدبيرها ومراقبتها."],
            [null, "تسهيل التواصل المباشر بين مقدمي الخدمات وزبنائهم."],
            [null, "منع الاحتيال ومحاربة الإعلانات الزائفة وضمان أمن جميع المستعملين."],
            [null, "إرسال الإشعارات المتعلقة بحسابك (تأكيدات، تنبيهات الإعلانات، الرسائل)."],
            [null, "قياس عدد الزيارات وتحسين تجربة المستعمل."],
            ["3. تقاسم المعطيات والمستفيدون منها", "لا تُباع معلوماتك الشخصية ولا تُكرى ولا تُحال إلى أطراف ثالثة. ولا تُتقاسم إلا في الحالات التالية:"],
            [null, "المعلومات العامة: بيانات الاتصال التي تختار عمدا جعلها علنية في إعلاناتك (رقم الهاتف، الاسم التجاري، المدينة) يمكن لزوار الموقع الاطلاع عليها."],
            [null, "المزودون التقنيون: يتدخل المناولون التقنيون (الاستضافة، حلول الدفع) في حدود ما يلزم لتقديم الخدمة فقط."],
            [null, "الالتزامات القانونية: بناء على طلب قانوني من السلطات الإدارية أو القضائية المختصة."],
            ["4. مدة الاحتفاظ بالمعطيات", ""],
            [null, "حسابات المستعملين: تُحفظ المعطيات طوال مدة نشاط حسابك، ثم تُحذف أو تُجهّل بعد 3 سنوات من الخمول المتواصل."],
            [null, "الإعلانات المنشورة: تُحفظ معلومات الإعلان طوال مدة نشره، ثم تُؤرشف وفق المدد القانونية المعمول بها."],
            [null, "معطيات الفوترة: تُحفظ وثائق أداء الخيارات المدفوعة وفق الالتزامات المحاسبية الجاري بها العمل."],
            ["5. أمن المعطيات", "يطبق NadorPro تدابير أمنية تقنية وتنظيمية ملائمة (تشفير المعطيات عبر شهادة SSL/HTTPS، تشفير كلمات المرور، تقييد الولوج إلى قواعد البيانات) لحماية معطياتك الشخصية من كل ولوج غير مرخص أو تغيير أو إفشاء أو إتلاف."],
            ["6. ملفات تعريف الارتباط", "يستعمل موقع NadorPro ملفات تعريف الارتباط الضرورية لعمل المنصة (الحفاظ على الجلسة، الأمن) وكذا ملفات مجهولة لقياس الجمهور. يمكنك في أي وقت ضبط متصفحك لرفضها أو تعطيلها، وإن كان ذلك قد يقيد الوصول إلى بعض الميزات."],
            ["7. تعديل السياسة", "يحتفظ NadorPro بالحق في تعديل سياسة الخصوصية هذه أو تحديثها في أي وقت لتواكب المستجدات التقنية أو القانونية. وسيُنشر كل تحديث مباشرة في هذه الصفحة مع تاريخ سريانه."],
            ["maj", "آخر تحديث: 28 أكتوبر 2026"]
        ] }
    }
};

TEXTES_SITE.apropos.es = { t: "🏙️ Quiénes somos", s: [
    [null, "NadorPro es el portal local de Nador y su región: un único lugar para encontrar un servicio, publicar o consultar anuncios, dar a conocer una actividad y descubrir oportunidades cerca de ti."],
    ["Lo que encontrarás", "Anuncios clasificados por categorías (Técnicos y Artesanos, Transporte y logística, Productos y equipos, Otros), una banda Flash con las noticias del momento y, en «Información útil» del menú, datos del día a día: horarios de oración, tiempo, trenes, farmacias de guardia y números útiles."],
    ["Nuestra misión", "Acercar a los vecinos, profesionales y comerciantes de la región, de forma sencilla y con respeto hacia todos."],
    ["Nuestros compromisos", "Un sitio sencillo, en francés, inglés, árabe y español, que funciona en el móvil y se puede instalar como una aplicación; anuncios publicados con respeto a la ley y a las personas; una protección seria de tus datos personales."],
    ["¿Una pregunta o una sugerencia?", "Escríbenos desde «Contáctanos» en el menú."]
] };
TEXTES_SITE.legal.es = { t: "⚖️ Política de privacidad", s: [
    [null, "Esta política de privacidad explica cómo la plataforma NadorPro utiliza y protege la información enviada mientras navegas y usas nuestros servicios."],
    ["1. Datos recopilados", "Cuando publicas, buscas o consultas anuncios y servicios en NadorPro, podemos recopilar la siguiente información:"],
    [null, "Información de la cuenta: nombre y apellidos, correo electrónico, número de teléfono, ciudad o zona y una contraseña segura."],
    [null, "Contenido de los anuncios: título del servicio, descripciones, fotos, ubicación del bien o servicio, precios y preferencias de contacto."],
    [null, "Comunicaciones: mensajes intercambiados entre los usuarios de la plataforma a través de nuestros formularios o de la mensajería interna."],
    [null, "Datos de pago: para las opciones de pago de visualización o promoción, las transacciones las gestionan proveedores de pago seguros y homologados. NadorPro no almacena ningún dato bancario en sus servidores."],
    [null, "Datos técnicos: dirección IP, tipo de navegador, dispositivo utilizado y datos de navegación necesarios para el buen funcionamiento del sitio."],
    ["2. Finalidades del tratamiento", "Los datos recopilados en NadorPro se utilizan exclusivamente para:"],
    [null, "Publicar, gestionar y moderar tus anuncios y ofertas de servicios."],
    [null, "Facilitar el contacto directo entre los prestadores de servicios y sus clientes."],
    [null, "Prevenir el fraude, combatir los anuncios falsos y garantizar la seguridad de todos los usuarios."],
    [null, "Enviar notificaciones relativas a tu cuenta (confirmaciones, alertas de anuncios, mensajes)."],
    [null, "Medir la audiencia del sitio y mejorar la experiencia de usuario."],
    ["3. Intercambio y destinatarios de los datos", "Tu información personal no se vende, no se alquila ni se cede a terceros. Solo se comparte en las situaciones siguientes:"],
    [null, "Información pública: los datos de contacto que decides hacer públicos en tus anuncios (número de teléfono, nombre comercial, ciudad) son visibles para los visitantes del sitio."],
    [null, "Proveedores técnicos: los subcontratistas técnicos (alojamiento web, soluciones de pago) intervienen únicamente en la medida necesaria para prestar el servicio."],
    [null, "Obligaciones legales: previo requerimiento legal de las autoridades administrativas o judiciales competentes."],
    ["4. Plazo de conservación de los datos", ""],
    [null, "Cuentas de usuario: los datos se conservan mientras tu cuenta esté activa y después se eliminan o anonimizan tras 3 años de inactividad continuada."],
    [null, "Anuncios publicados: la información de un anuncio se conserva mientras esté publicado y después se archiva conforme a los plazos legales aplicables."],
    [null, "Datos de facturación: los justificantes de pago de las opciones de pago se conservan conforme a las obligaciones contables vigentes."],
    ["5. Seguridad de los datos", "NadorPro aplica medidas de seguridad técnicas y organizativas adecuadas (cifrado de datos mediante certificado SSL/HTTPS, contraseñas con hash, acceso restringido a las bases de datos) para proteger tus datos personales frente a accesos no autorizados, alteración, divulgación o destrucción."],
    ["6. Gestión de cookies", "NadorPro utiliza cookies esenciales para el funcionamiento de la plataforma (mantenimiento de la sesión, seguridad) y cookies anónimas de medición de audiencia. Puedes configurar tu navegador en cualquier momento para rechazar o desactivar las cookies, aunque esto puede limitar el acceso a algunas funciones del sitio."],
    ["7. Modificaciones de la política", "NadorPro se reserva el derecho de modificar o actualizar esta política de privacidad en cualquier momento para reflejar cambios técnicos o legales. Toda actualización se publicará en esta página con su fecha de entrada en vigor."],
    ["maj", "Última actualización: 28 de octubre de 2026"]
] };

function ouvrirTexte(cle) {
    const d = TEXTES_SITE[cle], l = d[langueActuelle] || d.fr;
    $(cle + "-titre").textContent = l.t;
    const corps = $(cle + "-corps");
    corps.innerHTML = "";
    l.s.forEach(([h, texte]) => {
        if (h && h !== "maj") { const e = document.createElement("h4"); e.textContent = h; corps.appendChild(e); }
        if (!texte) return;
        const p = document.createElement("p");
        if (h === "maj") p.className = "maj";
        p.textContent = texte;
        corps.appendChild(p);
    });
    $("modal-" + cle).showModal();
}

(function () {
    const btn = $("btn-menu"), menu = $("menu-site");
    if (!btn || !menu) return;
    const fermer = () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", () => { const ouvrir = menu.hidden; menu.hidden = !ouvrir; btn.setAttribute("aria-expanded", String(ouvrir)); });
    document.addEventListener("click", e => {
        if (menu.hidden) return;
        if (!e.target.closest("#menu-site-wrap") || e.target.closest("#menu-site button")) fermer();
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") fermer(); });
    $("btn-infos").addEventListener("click", () => {
        if (typeof detailOuvert !== "undefined" && detailOuvert) fermerPageDetail();
        choisirCategorie("infos pratiques");
        actualiserInfos(true);
        const z = $("infos-pratiques"); if (z && !z.hidden) z.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("btn-apropos").addEventListener("click", () => ouvrirTexte("apropos"));
    $("btn-legal").addEventListener("click", () => ouvrirTexte("legal"));
})();

/* Fermer « Qui sommes-nous » et « Politique de confidentialité » en cliquant en dehors de la fenêtre */
["modal-apropos", "modal-legal"].forEach(id => {
    const d = $(id);
    if (!d) return;
    d.addEventListener("click", e => {
        const r = d.getBoundingClientRect();
        const dedans = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!dedans) d.close();
    });
});

/* Bande du haut : les symboles/emojis des boutons sont isolés dans <span class="ico"> (masqués sur téléphone, visibles sur grand écran) */
(function () {
    const bar = document.querySelector(".nouvelle-bande .actions-bar");
    if (!bar) return;
    const sym = /^[^\p{L}\p{N}]+/u;
    const maj = () => bar.querySelectorAll(":scope > button, :scope > .visiteurs").forEach(b => {
        const n = b.firstChild;
        if (n && n.nodeType === 3) {
            const m = n.nodeValue.match(sym);
            if (m) {
                const s = document.createElement("span");
                s.className = "ico"; s.textContent = m[0];
                n.nodeValue = n.nodeValue.slice(m[0].length);
                b.insertBefore(s, n);
                if (!n.nodeValue) n.remove();
            }
        }
        if (b.tagName === "BUTTON") {
            const txt = b.textContent.replace(sym, "").trim();
            if (txt && b.getAttribute("aria-label") !== txt) { b.setAttribute("aria-label", txt); b.title = txt; }
        }
    });
    maj();
    new MutationObserver(maj).observe(bar, { childList: true, characterData: true, subtree: true });
})();

/* Téléphone : le menu ☰ se place dans la ligne des catégories, juste à gauche de « Services » ; sur grand écran il reste dans la bande du haut */
(function () {
    const wrap = document.getElementById("menu-site-wrap"), gauche = document.querySelector(".bande-gauche"), cats = document.querySelector(".categories-container");
    if (!wrap || !gauche || !cats) return;
    const mq = window.matchMedia("(max-width: 600px)");
    const placer = () => {
        if (false) {
            const services = cats.querySelector('.categorie-btn[data-categorie="Services"]');
            cats.insertBefore(wrap, services || (cats.firstElementChild ? cats.firstElementChild.nextSibling : null));
        } else gauche.insertBefore(wrap, gauche.firstChild);
    };
    placer();
    if (mq.addEventListener) mq.addEventListener("change", placer); else mq.addListener(placer);
})();

/* ==================================================================
   CATÉGORIES : une ligne de pastilles (Artisans · Transport & logistique · Produits & matériels).
   Un toucher (ou un glissement vers le bas) déploie, sous la ligne, une bande décorée avec le logo
   de la catégorie et toutes ses sous-catégories détaillées.
   ================================================================== */
(function () {
    const dock = $("cat-dock"), rang = $("cat-rang"), zone = $("cat-zone"), feuilles = $("cat-feuilles"), voile = $("cat-voile"), puce = $("cat-puce");
    if (!dock || !rang || !zone || !feuilles || !voile) return;
    const T = (fr, en, ar, es) => idxLangue() === 3 ? (es ?? esDe(fr) ?? en) : [fr, en, ar][idxLangue()];
    const L = o => o[langueActuelle] || o.fr;
    const reduit = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bornes = (v, a, b) => Math.min(b, Math.max(a, v));

    /* Logos (trait 24×24) : clé à molette · camion · sac de courses */
    const LOGOS = {
        art: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
        all: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        log: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
        prod: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>'
    };
    const logo = theme => `<svg class="cat-logo" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${LOGOS[theme]}</svg>`;

    let courante = GROUPES[0], cleAvant = null, ouvert = false, p = 0, hauteur = 360, anim = 0, bloqueClic = false;

    const compter = (cle, sous) => (typeof annonces !== "undefined" ? annonces : [])
        .filter(a => cleCategorie(a.categorie) === cle && (!sous || aSousCat(a, sous))).length;

    function rendreRang() {
        const FLECHE = '<svg class="cat-fleche" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
        const nomToutes = (CATS_AFFICHAGE[langueActuelle] || CATS_AFFICHAGE.fr)["toutes"];
        rang.innerHTML = `<button type="button" class="cat-poignee cat-toutes" data-cle="toutes">${logo("all")}<span class="cat-poignee-titre">${esc(nomToutes)}</span></button>` +
            GROUPES.map(g => `<button type="button" class="cat-poignee cat-poignee--${g.theme}" data-cle="${esc(g.cle)}" aria-expanded="false" aria-controls="cat-feuilles">${logo(g.theme)}<span class="cat-poignee-titre deux">${esc(L(g.nom)).replace(/\s+/, "\n")}</span>${FLECHE}</button>`).join("");
        marquerRang();
    }
    function marquerRang() {
        rang.querySelectorAll(".cat-poignee").forEach(b => {
            if (b.classList.contains("cat-toutes")) { b.classList.toggle("actif", categorieActive === "toutes"); return; }
            const on = ouvert && b.dataset.cle === courante.cle;
            b.setAttribute("aria-expanded", String(on));
            b.classList.toggle("ouvert", on);
            b.classList.toggle("actif", categorieActive === b.dataset.cle);
        });
    }

    /* Pictogrammes des sous-catégories (clé = nom français sans accent) ; à défaut, le logo de la catégorie */
    const EMO = {
        "plombier": "🔧", "electricien": "⚡", "macon": "🧱", "peintre": "🎨", "carreleur et zellige": "🔲", "menuisier": "🪚",
        "soudeur et ferronnier": "🔥", "platrier": "🏗️", "mecanicien": "⚙️", "climatisation et froid": "❄️", "serrurier": "🔑",
        "vitrier et aluminium": "🪟", "couturier et tailleur": "🧵", "coiffure et beaute": "💇", "menage et nettoyage": "🧹",
        "jardinage": "🌿", "reparation electromenager": "🔌", "reparation telephone et informatique": "📱",
        "artisanat traditionnel": "🏺", "traiteur et fetes": "🎉", "photographe": "📷",
        "soutien scolaire": "📚", "cours particuliers": "🧑‍🏫", "langues": "🌍", "informatique": "💻", "formation professionnelle": "🎓",
        "auto-ecole": "🚦", "musique et arts": "🎵", "sport et coaching": "🏋️", "centres et ecoles privees": "🏫",
        "vente": "🏷️", "location": "🔑", "location vacances": "🏖️", "colocation": "🛋️", "terrains": "🏞️", "locaux commerciaux": "🏪",
        "voitures": "🚗", "motos": "🏍️", "camions et utilitaires": "🚚", "pieces et accessoires": "🔩", "velos": "🚲",
        "transport et demenagement": "📦", "taxi et chauffeur": "🚕", "location de voitures": "🚙", "livraison": "🛵",
        "navettes aeroport et port": "🛬", "transport touristique et excursions": "🚌", "transport scolaire et du personnel": "🚍", "transport de marchandises": "🚛", "transport frigorifique": "🧊", "transport de materiaux et benne": "🪨", "transport international": "🌍", "transport exceptionnel et grutage": "🏗️", "stockage et entrepots": "🏬", "transit et dedouanement": "🛃", "colis et groupage international": "📮", "emballage et manutention": "🧰", "location de camions et engins": "🚜",
        "materiaux de construction": "🧱", "outillage et materiel pro": "🛠️", "electromenager": "🧊", "informatique et telephones": "🖥️",
        "meubles et decoration": "🪑", "materiel agricole": "🚜", "vetements et chaussures": "👕", "alimentation et produits locaux": "🥖", "autres produits": "📦"
    };
    let filtreTxt = "";   // texte tapé dans la recherche du panneau

    function rendreBande() {
        const g = courante, actifSous = categorieActive === g.cle ? sousCategorieActive : null;
        const tous = g.sections.flatMap(s => s.subs), nb = Object.fromEntries(tous.map(n => [n, compter(g.cle, n)]));
        const max = Math.max(1, ...Object.values(nb));
        let k = 0;
        const corps = g.sections.map(sec => `
            <div class="cat-sec">
            ${sec.titre ? `<h4 class="cat-section-titre"><span aria-hidden="true">${sec.icone}</span>${esc(L(sec.titre))}</h4>` : ""}
            <ul class="cat-puces">${sec.subs.map(n => {
                const on = !!actifSous && norm(actifSous) === norm(n), c = nb[n];
                const ico = EMO[norm(n)] ? `<span class="cat-sous-ico" aria-hidden="true">${EMO[norm(n)]}</span>` : `<span class="cat-sous-ico" aria-hidden="true">${logo(g.theme)}</span>`;
                return `<li class="cat-sous-li" style="--i:${k++}" data-q="${esc(norm(SC[n].join(" ")))}"><button type="button" class="cat-sous${on ? " actif" : ""}" style="--pct:${Math.round(c / max * 100)}%" data-cle="${esc(g.cle)}" data-sous="${esc(n)}" aria-pressed="${on}">${ico}<span class="cat-sous-nom">${esc(SC[n][idxLangue()])}</span><span class="cat-n${c ? "" : " zero"}">${c}</span></button></li>`;
            }).join("")}</ul></div>`).join("");
        const total = compter(g.cle);
        feuilles.innerHTML = `<section class="cat-bande cat-bande--for" aria-label="${esc(L(g.nom))}">
                <header class="cat-bande-tete">
                    <span class="cat-logo-rond">${logo(g.theme)}</span>
                    <div class="cat-titre-bloc"><h3>${esc(L(g.nom))}</h3><span class="cat-bande-info">${total} ${T("annonces", "listings", "إعلانات", "anuncios")} · ${tous.length} ${T("sous-catégories", "subcategories", "فئات فرعية", "subcategorías")}</span></div>
                    <button type="button" class="cat-tout" data-cle="${esc(g.cle)}">${T("Tout voir", "See all", "عرض الكل")} (${total})</button>
                    <button type="button" class="cat-fermer" aria-label="${esc(t("fermer_cat"))}" title="${esc(t("fermer_cat"))}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
                </header>
                <div class="cat-bande-corps">
                    <label class="cat-recherche"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" class="cat-filtre-champ" autocomplete="off" enterkeyhint="search" value="${esc(filtreTxt)}" placeholder="${esc(T("Rechercher une sous-catégorie…", "Search a subcategory…", "ابحث عن فئة فرعية…", "Buscar una subcategoría…"))}" aria-label="${esc(T("Rechercher une sous-catégorie", "Search a subcategory", "ابحث عن فئة فرعية", "Buscar una subcategoría"))}"></label>
                    ${corps}
                    <p class="cat-vide" hidden>${T("Aucune sous-catégorie trouvée.", "No subcategory found.", "لا توجد فئة فرعية مطابقة.", "Ninguna subcategoría encontrada.")}</p>
                </div>
                <div class="cat-bande-bord" aria-hidden="true"></div>
            </section>
            <button type="button" class="cat-pied" data-cle="toutes"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h5v-5.5h3v5.5h5V10"/></svg><span>${esc(t("retour_principal"))}</span></button>`;
        appliquerFiltre();
        hauteur = Math.max(160, feuilles.offsetHeight);
    }
    /* Filtre en direct des sous-catégories pendant la frappe */
    function appliquerFiltre() {
        const q = norm(filtreTxt);
        let vus = 0;
        feuilles.querySelectorAll(".cat-sec").forEach(sec => {
            let n = 0;
            sec.querySelectorAll(".cat-sous-li").forEach(li => { const ok = !q || li.dataset.q.includes(q); li.hidden = !ok; if (ok) n++; });
            sec.hidden = !n; vus += n;
        });
        const v = feuilles.querySelector(".cat-vide"); if (v) v.hidden = vus > 0;
        hauteur = Math.max(160, feuilles.offsetHeight);
    }
    feuilles.addEventListener("input", e => {
        if (!e.target.classList || !e.target.classList.contains("cat-filtre-champ")) return;
        filtreTxt = e.target.value; appliquerFiltre();
    });

    function definirCourante(cle) {
        const g = GROUPES.find(x => x.cle === cle);
        if (!g || g === courante) return;
        courante = g; filtreTxt = "";
        if (!zone.hidden) { rendreBande(); feuilles.classList.remove("change"); void feuilles.offsetWidth; feuilles.classList.add("change"); }
        marquerRang();
    }

    /* p = 0 : la bande est rangée au-dessus ; p = 1 : elle est déployée sous la ligne de pastilles */
    function appliquer(v) { p = v; zone.style.setProperty("--p", v.toFixed(3)); }
    function placer() { zone.style.setProperty("--cat-haut", Math.max(0, Math.round(dock.getBoundingClientRect().bottom)) + "px"); }

    function animerVers(cible, fin) {
        cancelAnimationFrame(anim);
        if (reduit()) { appliquer(cible); if (fin) fin(); return; }
        const dep = p, t0 = performance.now(), duree = 140 + 360 * Math.abs(cible - dep);
        const pas = t => {
            const k = bornes((t - t0) / duree, 0, 1), e = 1 - Math.pow(1 - k, 3);
            appliquer(dep + (cible - dep) * e);
            if (k < 1) anim = requestAnimationFrame(pas); else if (fin) fin();
        };
        anim = requestAnimationFrame(pas);
    }
    function preparer() {
        if (zone.hidden) {
            placer(); appliquer(0);
            zone.hidden = false;
            document.documentElement.classList.add("cat-ouvert");
            rendreBande();
        }
        hauteur = Math.max(160, feuilles.offsetHeight);
    }
    function ouvrir() { preparer(); ouvert = true; marquerRang(); animerVers(1); }
    function fermer() {
        if (zone.contains(document.activeElement)) { const b = rang.querySelector(".ouvert") || rang.querySelector(".cat-poignee"); if (b) b.focus({ preventScroll: true }); }
        ouvert = false; marquerRang();
        animerVers(0, () => { if (!ouvert) { zone.hidden = true; document.documentElement.classList.remove("cat-ouvert"); } });
    }
    function ouvrirAvecPlace() {
        const r = dock.getBoundingClientRect();
        if (r.top > 40 && innerHeight - r.bottom < 420 && !reduit()) {
            window.scrollTo({ top: window.scrollY + r.top - 6, behavior: "smooth" });
            setTimeout(ouvrir, 340);
        } else ouvrir();
    }

    /* Glisser du doigt vers le bas : la bande suit le doigt ; au lâcher, la vitesse et la distance décident */
    /* Le tiroir est à droite, ou à gauche en arabe ; on le referme en le glissant vers son bord */
    const sens = () => document.documentElement.dir === "rtl" ? -1 : 1;
    function glisse(racine, filtre, avant) {
        let g = null;
        racine.addEventListener("pointerdown", e => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            const cap = filtre ? e.target.closest(filtre) : racine;
            if (!cap) return;
            if (avant) avant(cap);
            g = { id: e.pointerId, cap, x0: e.clientX, x: e.clientX, t: performance.now(), v: 0, origine: ouvert ? 1 : 0, depart: ouvert ? 1 : 0, drag: false };
        });
        racine.addEventListener("pointermove", e => {
            if (!g || e.pointerId !== g.id) return;
            if (!g.drag) {
                if (Math.abs(e.clientX - g.x0) < 8) return;
                g.drag = true; cancelAnimationFrame(anim);
                try { g.cap.setPointerCapture(e.pointerId); } catch (_) { /* sans importance */ }
                preparer();
                g.depart = p; g.x0 = e.clientX;
            }
            const now = performance.now();
            g.v = (e.clientX - g.x) / Math.max(1, now - g.t); g.x = e.clientX; g.t = now;
            appliquer(bornes(g.depart - sens() * (e.clientX - g.x0) / Math.max(200, feuilles.offsetWidth), 0, 1));
        });
        const fin = e => {
            if (!g || e.pointerId !== g.id) return;
            const f = g; g = null;
            if (!f.drag) return;
            bloqueClic = true; setTimeout(() => { bloqueClic = false; }, 350);
            const vf = f.v * sens(), ouvre = vf > 0.3 ? false : vf < -0.3 ? true : p > 0.5;
            if (ouvre) ouvrir(); else fermer();
        };
        racine.addEventListener("pointerup", fin);
        racine.addEventListener("pointercancel", fin);
    }
    glisse(feuilles, ".cat-bande-tete, .cat-pied");
    document.addEventListener("click", e => { if (bloqueClic) { e.stopPropagation(); e.preventDefault(); } }, true);

    /* Toucher une pastille : ouvre sa bande ; si la bande est déjà ouverte, change de catégorie ; même pastille = referme */
    rang.addEventListener("click", e => {
        const b = e.target.closest(".cat-poignee");
        if (!b) return;
        if (b.classList.contains("cat-toutes")) { cleAvant = null; choisirCategorie("toutes"); if (ouvert) fermer(); return; }
        const avant = cleAvant !== null ? cleAvant : courante.cle;
        cleAvant = null;
        if (ouvert && avant === b.dataset.cle) { fermer(); return; }
        definirCourante(b.dataset.cle);
        if (!ouvert) ouvrirAvecPlace(); else marquerRang();
    });
    rang.addEventListener("keydown", e => {
        const b = e.target.closest(".cat-poignee");
        if (!b) return;
        if (e.key === "ArrowDown" && !ouvert && !b.classList.contains("cat-toutes")) { e.preventDefault(); definirCourante(b.dataset.cle); ouvrirAvecPlace(); }
        if (e.key === "ArrowUp" && ouvert) { e.preventDefault(); fermer(); }
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            const bs = [...rang.querySelectorAll(".cat-poignee")], i = bs.indexOf(b);
            const sens = (e.key === "ArrowRight") === (document.documentElement.dir !== "rtl") ? 1 : -1;
            const n = bs[(i + sens + bs.length) % bs.length]; if (n) { e.preventDefault(); n.focus(); }
        }
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && ouvert) fermer(); });
    window.addEventListener("resize", () => { if (!zone.hidden) { placer(); hauteur = Math.max(160, feuilles.offsetHeight); } });

    /* Choix d'une sous-catégorie, de « Tout voir » ou de « Toutes les annonces » */
    feuilles.addEventListener("click", e => {
        if (e.target.closest(".cat-fermer")) { fermer(); return; }
        const b = e.target.closest("[data-cle]");
        if (!b) { if (!e.target.closest(".cat-bande")) fermer(); return; }
        choisirCategorie(b.dataset.cle, b.dataset.sous || undefined);
        if (b.classList.contains("cat-pied")) window.scrollTo({ top: 0, behavior: reduit() ? "auto" : "smooth" });
        fermer();
    });
    /* Un clic ailleurs que sur le tableau (et hors des pastilles) le referme */
    document.addEventListener("click", e => {
        if (!ouvert) return;
        if (e.target.closest(".cat-bande, .cat-pied, .cat-poignee")) return;
        fermer();
    });
    /* Dès qu'on touche n'importe quoi en dehors du tableau et des pastilles (en-tête, bande Flash, annonces, menu…), il se referme */
    document.addEventListener("pointerdown", e => {
        if (!ouvert || !e.target.closest) return;
        if (e.target.closest(".cat-zone, .cat-poignee")) return;   /* la zone (voile) se referme déjà par son propre clic */
        fermer();
    }, true);
    if (puce) puce.addEventListener("click", () => choisirCategorie("toutes"));

    /* Rappel du choix en cours sous la ligne de pastilles */
    function majDock() {
        marquerRang();
        if (!puce) return;
        if (categorieActive === "toutes") { puce.hidden = true; return; }
        const nom = (CATS_AFFICHAGE[langueActuelle] || CATS_AFFICHAGE.fr)[categorieActive] || categorieActive;
        const texte = (ICONES_CATS[categorieActive] || "") + " " + nom + (sousCategorieActive ? " › " + nomSousCat(categorieActive, sousCategorieActive) : "");
        puce.hidden = false;
        puce.querySelector(".cat-puce-txt").textContent = texte;
        puce.title = T("Retirer le filtre", "Clear filter", "إزالة التصفية");
        puce.setAttribute("aria-label", puce.title + " : " + texte);
    }
    const _choisir = choisirCategorie;
    choisirCategorie = function (c, s) { _choisir(c, s); majDock(); if (!zone.hidden) rendreBande(); };
    const _langue = changerLangue;
    changerLangue = function (l) { _langue(l); rendreRang(); majDock(); if (!zone.hidden) rendreBande(); };
    rendreRang();
    majDock();
})();

/* ==================================================================
   APPLICATION MOBILE : favoris, barre de navigation du bas (Accueil · Favoris · Messages · Profil),
   flèche de la bande Flash et bouton Publier
   ================================================================== */
function basculerFavori(id) {
    if (!exigerCompteFavoris()) return;      // réservé aux visiteurs ayant un compte
    id = String(id);
    favoris = estFavori(id) ? favoris.filter(x => x !== id) : favoris.concat(id);
    try { localStorage.setItem(cleFavoris(), JSON.stringify(favoris)); } catch (e) {}
    afficherAnnonces();
}

/* Met à jour l'onglet actif de la barre du bas et le titre de la liste */
function majNav() {
    document.querySelectorAll("#nav-bas .nav-item").forEach(b => {
        const n = b.dataset.nav;
        if (n !== "accueil" && n !== "favoris") return;
        const on = (n === "favoris") === modeFavoris;
        b.classList.toggle("actif", on);
        if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    const h = document.querySelector(".card-section h2");
    if (h) h.textContent = t(modeFavoris ? "fav_titre" : "annonces_titre");
}

/* Choisir une catégorie quitte la vue « Favoris » */
const _choisirNav = choisirCategorie;
choisirCategorie = function (c, s) { modeFavoris = false; _choisirNav(c, s); majNav(); };

/* En vue « Favoris », seules les annonces favorites sont listées (la recherche par mot clé reste active) */
const _filtrerFav = filtrerParCategorie;
filtrerParCategorie = l => modeFavoris ? l.filter(a => estFavori(a.id)) : _filtrerFav(l);

(function () {
    const nav = document.getElementById("nav-bas");
    if (nav) nav.addEventListener("click", e => {
        const b = e.target.closest(".nav-item");
        if (!b) return;
        const quitterDetail = () => { if (typeof detailOuvert !== "undefined" && detailOuvert) fermerPageDetail(); };
        switch (b.dataset.nav) {
            case "accueil": {
                const etaitFav = modeFavoris;
                modeFavoris = false;
                retourAccueil();   // ferme les fenêtres et la page de détail, remonte en haut
                if (categorieActive !== "toutes") choisirCategorie("toutes"); else if (etaitFav) afficherAnnonces();
                majNav();
                break;
            }
            case "favoris":
                if (!exigerCompteFavoris()) break;
                document.querySelectorAll("dialog[open]").forEach(d => d.close());
                quitterDetail();
                modeFavoris = !modeFavoris;
                afficherAnnonces();
                window.scrollTo({ top: 0, behavior: "smooth" });
                break;
            case "messages":
                ouvrirContact();
                break;
            case "profil":
                quitterDetail();
                document.getElementById("modal-profil").showModal();
                break;
        }
    });

    /* Flèche de la bande Flash : ouvre le premier flash */
    const fl = document.getElementById("flash-chevron");
    if (fl) fl.addEventListener("click", () => { if (flashs.length) ouvrirDetailFlash(flashs[0].id); });

    /* Bouton « Publier » : le symbole ➕ du texte est isolé (le dessin du + est fait en CSS) */
    const pub = document.getElementById("btn-ouvrir-depot");
    if (pub) {
        const sym = /^[^\p{L}\p{N}]+/u;
        const maj = () => {
            const n = pub.firstChild;
            if (n && n.nodeType === 3) {
                const m = n.nodeValue.match(sym);
                if (m) {
                    const s = document.createElement("span");
                    s.className = "ico"; s.textContent = m[0];
                    n.nodeValue = n.nodeValue.slice(m[0].length);
                    pub.insertBefore(s, n);
                    if (!n.nodeValue) n.remove();
                }
            }
        };
        maj();
        new MutationObserver(maj).observe(pub, { childList: true, characterData: true, subtree: true });
    }
    majNav();
})();

/* Photos dynamiques : les annonces à plusieurs photos les font défiler seules quand elles sont à l'écran */
setInterval(() => {
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.querySelector("dialog[open]") || document.body.classList.contains("mode-detail")) return;
    document.querySelectorAll("#grille-annonces .carte-annonce .carrousel-container").forEach(c => {
        const r = c.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || c.matches(":hover") || c.querySelector("video")) return;
        const id = c.id.slice(4), a = trouver(id);
        if (a && a.medias.length > 1 && a.medias.every(m => m.type !== "video")) changerMedia(id, 1);
    });
}, 4000);
