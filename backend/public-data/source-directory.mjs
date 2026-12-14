const FULL_DIRECTORY = Object.freeze({
  "schema": 1,
  "revision": 11,
  "newsEndpoint": null,
  "sources": [
    {
      "name": "Como 1907",
      "website": "https://comofootball.com/en/latest-news/",
      "feed": null,
      "dedicated": true,
      "language": "en",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Como 1907 (IT)",
      "website": "https://comofootball.com/ultime-notizie/",
      "feed": null,
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Tutto Calcio Como",
      "website": "https://www.tuttocalciocomo.it/",
      "feed": "https://www.tuttocalciocomo.it/rss/",
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "TUTTOmercatoWEB",
      "website": "https://www.tuttomercatoweb.com/como/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "La Provincia di Como",
      "website": "https://www.laprovinciadicomo.it/publisher/sport/calcio/como-calcio/section/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Espansione TV",
      "website": "https://www.espansionetv.it/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Sky Sport",
      "website": "https://sport.sky.it/calcio/serie-a",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Corriere dello Sport",
      "website": "https://www.corrieredellosport.it/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Calcio Como",
      "website": "https://www.calciocomo.it/",
      "feed": null,
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Calcio Como · Transfers",
      "website": "https://www.calciocomo.it/news/calciomercato/",
      "feed": null,
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Tutto Calcio Como · Transfers",
      "website": "https://www.tuttocalciocomo.it/mercato/",
      "feed": "https://www.tuttocalciocomo.it/rss/?section=6",
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false,
      "forcedCategory": "Transfers",
      "requiredSection": "mercato"
    },
    {
      "name": "Calcio Como · Academy",
      "website": "https://www.calciocomo.it/news/settore-giovanile/",
      "feed": null,
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Tutto Calcio Como · Academy",
      "website": "https://www.tuttocalciocomo.it/giovanili/",
      "feed": "https://www.tuttocalciocomo.it/rss/?section=11",
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false,
      "forcedCategory": "Academy",
      "requiredSection": "giovanili"
    },
    {
      "name": "Tutto Calcio Como · Women",
      "website": "https://www.tuttocalciocomo.it/women/",
      "feed": "https://www.tuttocalciocomo.it/rss/?section=12",
      "dedicated": true,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false,
      "forcedCategory": "Women",
      "requiredSection": "women"
    },
    {
      "name": "Official tickets",
      "website": "https://tickets.comofootball.com/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "UEFA Youth League",
      "website": "https://www.uefa.com/uefayouthleague/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Lariosport",
      "website": "https://www.lariosport.it/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Gianluca Di Marzio",
      "website": "https://gianlucadimarzio.com/",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    },
    {
      "name": "Fabrizio Romano",
      "website": "https://x.com/FabrizioRomano",
      "feed": null,
      "dedicated": false,
      "language": "it",
      "imageHosts": [],
      "serverEnabled": false,
      "previewMetadata": false
    }
  ]
});

// Retain all integration metadata internally; expose only launch publishers.
const launchNames=new Set(["Como 1907","Como 1907 (IT)","Tutto Calcio Como","Tutto Calcio Como · Transfers","Tutto Calcio Como · Academy","Tutto Calcio Como · Women","Official tickets"]);
export const SOURCE_DIRECTORY=Object.freeze({...FULL_DIRECTORY,sources:FULL_DIRECTORY.sources.filter(s=>launchNames.has(s.name))});
export function launchArticle(a){
 if(!a||!launchNames.has(a.publisher))return false;
 const hosts=a.publisher.startsWith("Tutto Calcio Como")?["tuttocalciocomo.it"]:["comofootball.com","tickets.comofootball.com"];
 return [a.url,a.urlIT].every(raw=>{
  try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&hosts.includes(u.hostname.replace(/^www\./,""));}catch{return false;}
 });
}
