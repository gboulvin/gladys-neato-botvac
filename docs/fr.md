# Neato Botvac

Pilotez vos aspirateurs robots Neato depuis Gladys : démarrage, pause, retour à la base et niveau de batterie.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes, cherchez **Neato Botvac** et cliquez sur **Installer**. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration**, saisissez l'e-mail et le mot de passe de votre compte Neato (celui de l'application Neato), puis enregistrez. Les robots du compte sont trouvés automatiquement ; le bouton **Tester la connexion** permet de vérifier. L'intervalle de rafraîchissement (60 s minimum) règle la fréquence de lecture des robots.

L'intégration passe par le **cloud** Neato (pas de connexion locale) : les robots doivent être en ligne dans l'application Neato. Le mot de passe n'est envoyé qu'à Neato et n'apparaît jamais dans les logs.

## Utilisation

Chaque robot apparaît comme un appareil avec trois fonctions : **Batterie** (pourcentage), **Nettoyage** (activé : lance ou reprend un nettoyage, désactivé : le met en pause) et **Retour à la base**. Ajoutez-les à vos tableaux de bord depuis la page de l'appareil.

La carte de nettoyage de l'application Neato n'est pas encore disponible dans Gladys.

## Scènes et tableaux de bord

**Déclencheurs** : _Nettoyage terminé_ et _Erreur du robot_ (coincé, bac plein...), avec un filtre par robot et les variables `robot` et `error`.

**Actions** : _Démarrer le nettoyage_ (mode éco ou turbo, reprend un nettoyage en pause), _Mettre en pause_ et _Retour à la base_.

**Widget** _Robot Neato_ : batterie, état et boutons démarrer, pause et base du robot choisi dans les réglages du widget.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-neato-botvac/issues).
