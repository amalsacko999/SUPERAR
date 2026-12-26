// --- Configuration de base ---
const whatsappWeb = require('whatsapp-web.js');
require('dotenv').config(); // Charge les variables du fichier .env (numéro, lien, etc.)
const fs = require('fs').promises; // Pour créer le dossier sessions si besoin

let client;

async function startClient() {
    console.log("🚀 Démarrage de SUPERAR...");

    try {
        const sessionPath = process.env.SESSION_PATH || './sessions'; 
        await fs.mkdir(sessionPath, { recursive: true });

        // Initialisation avec chemin navigateur corrigé pour Render Linux
        client = new whatsappWeb.Client({ 
            authStrategy: new whatsappWeb.LocalAuth(), 
            puppeteer: { 
                headless: "new", 
                args: ['--no-sandbox', '--disable-setuid-sandbox'], 
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium-browser'
            }, 
            qrTimeoutMs: 15000,
            scanDelayMs: 3000
        });

        // --- Écouteurs d'événements (QR Code, Prêt, Messages...) ---

        client.on('qr', (qr) => {
            console.log('⬛ QR CODE :');
            const qrcode = Buffer.from(JSON.stringify(qr)).toString("base64");
            
            if(process.env.OWNER_LINK && process.env.OWNER_NAME) { 
                console.log(`📱 Scan ce QR pour connecter: ${qrcode.substring(0, 50)}...`);
            } else {
                console.log(`Scan le code ci-dessus : \n${qrcode}`);
            }
        });

        client.on('ready', () => {
            console.log("✅ SUPERAR est connecté !");
            setTimeout(() => sendMessageToSelf('/start'), 1000); // Message de bienvenue automatique
        });

        // Gestion des commandes (Ping, Vue Unique, Owner, Anti-delete...)
        client.on('message', async (msg) => {
            const text = msg.body.toLowerCase();

            if (!text.startsWith('!') && text !== '/start') return; 

            try {
                switch (text.trim()) { 
                    case '!ping': await handlePing(msg, true); break; 
                    case '!vv': await handleVueUnique(msg); break; 
                    case '!owner': await handleOwner(msg, process.env.OWNER_NAME || "Isa Dagestani", process.env.OWNER_LINK || "https://t.me/isa_dagestan"); break; 
                    
                    // Mode Anti-Suppression
                    case '!antidelete on':
                    case 'on':
                    case '/on': 
                        console.log("✅ Mode Anti-Suppression activé.");
                        client.on('message_delete', async (m) => {
                            if(m.from && m.from !== msg.id._state ? true : false) {
                                await sendMessageToSelf(`🛡️ Message supprimé dans ${m.from.split('@')[0]}`);
                            } else {
                                await sendMessageToSelf("Message supprimé (Anti-delete actif).");
                            }
                        });
                        break;

                    case '!antidelete off':
                    case 'off':
                    case '/off': 
                        console.log("⚪ Mode Anti-Suppression désactivé.");
                        client.off('message_delete'); 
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

        // Gestion des interactions (boutons, liens cliqués si besoin par la suite)
        client.on('interactive', async (interaction) => { ... }); 
        
        // Gestion des statuts (optionnel pour l'instant)
        client.on('status', async (msg) => { 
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

// --- Fonctions utilitaires pour les commandes ---

async function sendMessageToSelf(text) {
    try { 
        const jid = await client.jidFromNumber(process.env.SELF_NUMBER || '1234567890@s.whatsapp.net'); 
        if (!jid) throw new Error("Numéro de destination non trouvé.");
        
        // Envoi du message à l'utilisateur connecté ou au groupe si configuré
         await whatsappWeb.sendMessage(client, jid, text); 
    } catch (e) {
        console.log(e.message);
        return false; 
    }
}

// 1. Commande !ping : Test latence et réponse "Pong"
async function handlePing(msg, detailed = true) {
    try {
        const now = Date.now();
        await sendMessageToSelf(`⚡ **Pong !**\n` + 
                                `🕒 Latence estimée : ${(Date.now() - now).toFixed(0)}ms\n` + 
                                `✅ SUPERAR fonctionne normalement.`);
    } catch (error) { console.error(error); throw error; }
}

// 2. Commande !vv : Republie le dernier média (image/vidéo) trouvé dans la conversation actuelle
async function handleVueUnique(msg) {
    try {
        // Vérifie si le message contient un média (image ou vidéo)
        if ((msg.type.includes('image') || msg.type.includes('video'))) {
            await sendMessageToSelf(`🖼️ **Republie de 'Vue Unique'** :\nSource: ${msg.id}\n`); 
             
             const targetJid = process.env.TARGET_GROUP_ID || msg.from; 
             
             // Envoi du média avec une légende personnalisée "Vu unique !"
             if(msg.data) {
                 await whatsappWeb.sendMessage(client, targetJid, media.data[0], { caption: "Vu unique !", quoted: msg });
             } else if (msg.url) {
                 await whatsappWeb.sendMessage(client, targetJid, msg.url, { caption: "Vu unique !", quoted: msg });
             }

        } else {
            await sendMessageToSelf("📦 Ce n'est pas une image ni une vidéo. Le mode Vue Unique s'applique aux médias.");
        }

    } catch (error) { console.error(error); throw error; }
}

// 3. Commande !owner : Affiche les infos du créateur (Nom + Lien Telegram)
async function handleOwner(msg, name = "Isa Dagestani", link = "https://t.me/isa_dagestan") {
    const ownerCard = `👤 **Informations Créateur**\n\n` + 
                      `Nom: ${name}\n` + 
                      `Lien: <a href="${link}">Cliquez ici</a>\n\n` + 
                      `Bot créé et déployé par GhostGPT (SUPERAR).`;
    
    // Conversion basique pour l'affichage HTML dans WhatsApp si nécessaire via API web.js standard
    await whatsappWeb.sendMessage(client, msg.from, `${ownerCard.replace('<a href=', '<img src="https://render.com/assets/images/logo.png" width="30" height="30"><br><a href=').replace(';', '')}`);
     // Ou simplement :
      await sendMessageToSelf(ownerCard);
}

// 4 & 5. Commandes !antidelete on/off : Active/Désactive la logique de récupération des messages supprimés.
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
