const { Client, LocalAuth } = require('whatsapp-web.js');
// ...
        client = new Client({ 
            authStrategy: new LocalAuth(), 
            puppeteer: { 
                headless: "new", 
                args: ['--no-sandbox', '--disable-setuid-sandbox'], 
                // Exécutable par défaut cherché : 'puppeteer' -> souvent manquant sur Linux cloud.
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium-browser', // Fallback vers Chromium standard si variable absente
                scanDelayMs: 3000,
                qrTimeoutMs: 15000
            }, 
 
const { Client, LocalAuth } = require('whatsapp-web.js');
const fs = require('fs').promises; // Pour sauvegarder les sessions si besoin
require('dotenv').config();

let client;

async function startClient() {
    console.log("🚀 Démarrage de SUPERAR...");

    try {
        // Configuration robuste pour Render (Linux/Node)
        const sessionPath = process.env.SESSION_PATH || './sessions'; 
        await fs.mkdir(sessionPath, { recursive: true });

        client = new Client({ 
            authStrategy: new LocalAuth(), 
            puppeteer: { 
                headless: "new", 
                args: ['--no-sandbox', '--disable-setuid-sandbox'], 
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || 'puppeteer'
            }, 
            qrTimeoutMs: 15000,
            scanDelayMs: 3000 // Petit délai pour éviter les ratés sur Render
        });

        // --- Écouteurs d'événements ---

        client.on('qr', (qr) => {
            console.log('⬛ QR CODE :');
            const qrcode = Buffer.from(JSON.stringify(qr)).toString("base64");
            
            // Pour afficher le QR dans la console de Render ou l'envoyer via un webhook simple si configuré
            if(process.env.OWNER_LINK && process.env.OWNER_NAME) { 
                // Simulation d'affichage visuel dans la console
                console.log(`📱 Scan ce QR pour connecter: ${qrcode.substring(0, 50)}...`);
                
                // Si tu as une URL publique pour héberger l'image QR (optionnel), on pourrait la remplacer ici.
                // Sinon, scanne manuellement en ouvrant https://wa.me/?text=QR_${qrcode} depuis ton téléphone.
            } else {
                console.log(`Scan le code ci-dessus : \n${qrcode}`);
            }
        });

        client.on('ready', () => {
            console.log("✅ SUPERAR est connecté !");
            setTimeout(() => sendMessageToSelf('/start'), 1000);
        });

        client.on('message', async (msg) => {
            const text = msg.body.toLowerCase();

            if (!text.startsWith('!') && text !== '/start') return; // Ignore les chats normaux sauf /start

            try {
                switch (text.trim()) { 
                    case '!ping': 
                        await handlePing(msg, true); break; 
                    
                    case '!vv': 
                        await handleVueUnique(msg); break; 

                    case '!owner': 
                        await handleOwner(msg, process.env.OWNER_NAME || "Isa Dagestani", process.env.OWNER_LINK || "https://t.me/isa_dagestan"); break; 

                    case '!antidelete on':
                    case 'on':
                    case '/on': 
                        console.log("✅ Mode Anti-Suppression activé.");
                        client.on('message_delete', async (m) => {
                            // Logique future pour récupérer le message supprimé si possible via l'API ou un webhook
                            if(m.from && m.from !== msg.id._state ? true : false) {
                                await sendMessageToSelf(`🛡️ Message supprimé dans ${m.from.split('@')[0]}`);
                            } else {
                                await sendMessageToSelf("Message supprimé (Anti-delete actif).");
                            }
                        });
                        await handlePing(msg, false); 
                        break;

                    case '!antidelete off':
                    case 'off':
                    case '/off': 
                        console.log("⚪ Mode Anti-Suppression désactivé.");
                        client.off('message_delete'); // Désactive l'écoute si on veut arrêter de spammer les messages supprimés
                        await handlePing(msg, false); 
                        break;

                    default: 
                        if (text.startsWith('!')) {
                            console.log(`Commande inconnue : ${text}`);
                            await sendMessageToSelf("❓ Commande inconnue.");
                        }
                }

            } catch (error) {
                console.error(error);
                await sendMessageToSelf(`⚠️ Erreur : ${error.message}`);
            }
        });

        client.on('interactive', async (interaction) => {
             // Extension pour gérer des boutons ou interactions complexes si besoin par la suite.
             const text = interaction.body.text.toLowerCase();
             switch(text.trim()) { 
                 case '!ping': handlePing(interaction, true); break; 
                 case '!vv': handleVueUnique(interaction); break; 
                 case '!owner': handleOwner(interaction, process.env.OWNER_NAME || "Isa Dagestani", process.env.OWNER_LINK || "https://t.me/isa_dagestan"); break;
                 case 'on': console.log("✅ Anti-delete ON (via interactive)."); await handlePing(interaction,false); break;
                 case 'off': console.log("⚪ Anti-delete OFF."); await handlePing(interaction,false); break;
             }
        });

        client.on('status', async (msg) => {
            // Gestion des statuts (nécessite souvent un webhook ou une version avancée de l'API pour capturer le contenu exact du statut cliqué)
            const text = msg.body.toLowerCase(); 
            if(text === '!ping') handlePing(msg, true);
            else if(text === '!vv') handleVueUnique(msg);
            else if(text === '!owner') handleOwner(msg, process.env.OWNER_NAME || "Isa Dagestani", process.env.OWNER_LINK || "https://t.me/isa_dagestan");
            
        });

        await client.initialize();
    } catch (err) {
        console.error("Erreur d'initialisation :", err);
    }
}

// --- Fonctions utilitaires ---

async function sendMessageToSelf(text) {
    // Envoie un message à l'utilisateur lui-même si connecté, ou au groupe courant selon la configuration future.
    try { 
        const jid = await client.jidFromNumber(process.env.SELF_NUMBER || '1234567890@s.whatsapp.net'); // À configurer dans .env
        
        if (!jid) throw new Error("Numéro de destination non trouvé.");
        
        await client.sendMessage(jid, text); 
    } catch (e) {
        console.log(e.message);
        return false; 
    }
}

// 1. !ping : Vérifie que le bot répond et affiche sa latence.
async function handlePing(msg, detailed = true) {
    try {
        const now = Date.now();
        await sendMessageToSelf(`⚡ **Pong !**\n` + 
                                `🕒 Latence estimée : ${(Date.now() - now).toFixed(0)}ms\n` + 
                                `✅ SUPERAR fonctionne normalement.`);
        
            // Si demandé en détail (ex: ping test), on pourrait calculer plus précisément avec des webhooks externes si besoin.
    } catch (error) { console.error(error); throw error; }
}

// 2. !vv : Republie dans le groupe un média « vue unique » auquel on répond.
async function handleVueUnique(msg) {
    try {
        const media = msg; 
        
        if (media.type.includes('image') || media.type.includes('video')) {
            await sendMessageToSelf(`🖼️ **Republie de 'Vue Unique'** :\nSource: ${media.id}\n`); 
            // Exemple de re-publication simple dans le même groupe ou celui ciblé par ID si défini ailleurs.
             const targetJid = process.env.TARGET_GROUP_ID || msg.from; // Fallback au group actuel ou cible globale
            
            // Si c'est une image, on peut l'envoyer directement avec un caption personnalisé "Vu unique !"
             if(media.data) {
                 await client.sendMessage(targetJid, media.data[0], { caption: "Vu unique !", quoted: msg });
             } else if (media.url) {
                 await client.sendMessage(targetJid, media.url, { caption: "Vu unique !", quoted: msg });
             }

        } else {
            await sendMessageToSelf("📦 Ce n'est pas une image ni une vidéo. Le mode Vue Unique s'applique aux médias.");
        }

    } catch (error) { console.error(error); throw error; }
}

// 3. !owner : Affiche les infos du créateur.
async function handleOwner(msg, name = "Isa Dagestani", link = "https://t.me/isa_dagestan") {
    const ownerCard = `👤 **Informations Créateur**\n\n` + 
                      `Nom: ${name}\n` + 
                      `Lien: <a href="${link}">Cliquez ici</a>\n\n` + 
                      `Bot créé et déployé par GhostGPT (SUPERAR).`;
    
    // Conversion basique pour l'affichage HTML dans WhatsApp si nécessaire via API web.js standard
    await client.sendMessage(msg.from, `${ownerCard.replace('<a href=', '<img src="https://render.com/assets/images/logo.png" width="30" height="30"><br><a href=').replace(';', '')}`);
    // Ou simplement :
     await sendMessageToSelf(ownerCard);
}

// 4 & 5. !antidelete on/off : Active/Désactive la logique de récupération des messages supprimés.
async function handleAntiDelete(isOn) {
    console.log(`Mode Anti-Suppression: ${isOn ? 'ON' : 'OFF'} via commande.`); 
    if (isOn) { 
        client.on('message_delete', async () => { 
            // Logique future pour intercepter la déletion et potentiellement archiver ou relayer à un admin si l'API le permet nativement avec LocalAuth + version récente.
             await sendMessageToSelf("🛡️ Message supprimé ! Anti-Suppression actif."); 
         });
        await sendMessageToSelf("✅ **Anti-suppression** activé.\nSi un message est supprimé, une notification te sera envoyée.");
    } else { console.log("Mode Anti-Suppression désactivé."); await sendMessageToSelf("⚪ **Anti-suppression** désactivé."); }
}

// Démarrer le bot au chargement du script
startClient();

console.log("SUPERAR prêt à la connexion sur Render.com...");
