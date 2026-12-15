# Neato Botvac (Vacuula)

Pilotez vos aspirateurs robots Neato Botvac depuis Gladys : démarrage, pause, retour à la base et niveau de batterie.

## Avant de commencer : Vacuula

Neato (racheté par Vorwerk) a arrêté son cloud fin 2025 : l'application Neato et les anciennes intégrations ne fonctionnent plus. Cette intégration passe désormais par [Vacuula](https://github.com/vacuula/vacuula), un serveur libre, maintenu par la communauté, qui remplace le cloud Neato **chez vous, sur votre réseau local**. Il vous faut donc :

1. **Le serveur Vacuula**, qui tourne en permanence : avec Docker Compose, comme module Home Assistant, ou en LXC (voir son README). Il utilise les ports 8050 (page web et API), 335 (robots D3 à D7) et 3443 (robots D8 à D10).
2. **Vos robots connectés à Vacuula**, une fois pour toutes, avec l'[installateur Vacuula](https://github.com/vacuula/installer) (Windows, Linux, macOS ; le robot se branche en USB). Rien à démonter.
3. Vérifier que vos robots apparaissent bien dans la page web de Vacuula (`http://<adresse>:8050`).

Robots compatibles avec Vacuula : Botvac D3, D4, D5, D6, D7 (génération 3) et D8, D9, D10, D800 (génération 4). Le Botvac Connected d'origine n'est pas encore pris en charge par Vacuula.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes, cherchez **Neato Botvac (Vacuula)** et cliquez sur **Installer**. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration**, saisissez l'**adresse du serveur Vacuula** avec son port, par exemple `http://192.168.1.20:8050`, puis enregistrez. Utilisez l'adresse IP de la machine : le nom `vacuula.local` n'est pas résolu depuis le conteneur de l'intégration. Les robots connus de Vacuula sont trouvés automatiquement ; le bouton **Tester la connexion** indique combien il y en a et combien sont en ligne. L'intervalle de rafraîchissement (60 s minimum) règle la fréquence de lecture des robots.

Tout reste sur votre réseau local : aucun compte, aucun mot de passe. L'API de Vacuula n'a pas d'authentification : ne l'exposez pas sur Internet.

Si vous utilisiez déjà cette intégration avec le cloud Neato, vos robots D3 à D7 devraient retrouver leurs appareils Gladys existants (même numéro de série).

## Utilisation

Chaque robot apparaît comme un appareil avec trois fonctions : **Batterie** (pourcentage), **Nettoyage** (activé : lance ou reprend un nettoyage de toute la maison, désactivé : le met en pause) et **Retour à la base** (met d'abord en pause un robot en plein nettoyage). Ajoutez-les à vos tableaux de bord depuis la page de l'appareil.

Les cartes, zones, plannings et l'historique des nettoyages se gèrent dans la page web de Vacuula.

## Scènes et tableaux de bord

**Déclencheurs** : _Nettoyage terminé_ et _Erreur du robot_ (coincé, bac plein...), avec un filtre par robot et les variables `robot` et `error`.

**Actions** : _Démarrer le nettoyage_ (mode éco ou turbo, reprend un nettoyage en pause), _Mettre en pause_ et _Retour à la base_.

**Widget** _Robot Neato_ : batterie, état (dont « Hors ligne » quand le robot n'est pas connecté à Vacuula) et boutons démarrer, pause et base du robot choisi dans les réglages du widget.

## Dépannage

- **« Serveur Vacuula injoignable »** : vérifiez l'adresse et le port, que le serveur tourne, et que la machine de Gladys peut le joindre (`curl http://<adresse>:8050/api/robots`).
- **Robot « Hors ligne »** : il est éteint, hors Wi-Fi ou déconnecté de Vacuula. Vérifiez-le dans la page web de Vacuula ; un redémarrage du robot suffit souvent.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-neato-botvac/issues). Les problèmes du serveur Vacuula lui-même se signalent sur [son dépôt](https://github.com/vacuula/vacuula/issues).
