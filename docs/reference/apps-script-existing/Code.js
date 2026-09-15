/*
 *
 * Google Maps Formulas for Google Sheets
 *
 * Written by Amit Agarwal
 *
 * Web: https://labnol.org/google-maps-formulas-for-sheets-200817
 *
 */

function clearAllCache() {

}

const md5 = (key = "") => {
  const code = key.toLowerCase().replace(/\s/g, "");
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, key)
    .map((char) => (char + 256).toString(16).slice(-2))
    .join("");
};

const getCache = (key) => {
  return CacheService.getDocumentCache().get(md5(key));
};

const setCache = (key, value) => {
  const expirationInSeconds = 60; // max is 6 hours
  CacheService.getDocumentCache().put(md5(key), value, expirationInSeconds);
};
const CLEAR_ALL_CACHE = () => {
  try {
    CacheService.getDocumentCache().removeAll();
    return "All cache cleared successfully!";
  } catch (error) {
    return "Error clearing cache: " + error.toString();
  }
};

const CLEAR_MAPS_CACHE = () => {
  try {
    // Since we can't selectively remove cache entries, we'll remove all
    // This is a limitation of Google Apps Script CacheService
    CacheService.getDocumentCache().removeAll();
    return "Maps cache cleared successfully!";
  } catch (error) {
    return "Error clearing maps cache: " + error.toString();
  }
};

const GET_CACHE_INFO = () => {
  try {
    const testKey = "cache_test_" + new Date().getTime();
    CacheService.getDocumentCache().put(testKey, "test", 1);
    const retrieved = CacheService.getDocumentCache().get(testKey);
    CacheService.getDocumentCache().remove(testKey);
    
    return retrieved ? "Cache is working normally" : "Cache may have issues";
  } catch (error) {
    return "Cache error: " + error.toString();
  }
};

const SETUP_AUTO_CLEAR_CACHE = () => {
  try {
    // Delete existing triggers first
    STOP_AUTO_CLEAR_CACHE();
    
    // Create new trigger to run every minute
    ScriptApp.newTrigger('autoClearCache')
      .timeBased()
      .everyMinutes(1)
      .create();
    
    return "Auto cache clear setup successfully! Cache will clear every 60 seconds.";
  } catch (error) {
    return "Error setting up auto clear: " + error.toString();
  }
};

const STOP_AUTO_CLEAR_CACHE = () => {
  try {
    const triggers = ScriptApp.getProjectTriggers();
    let deletedCount = 0;
    
    triggers.forEach(trigger => {
      if (trigger.getHandlerFunction() === 'autoClearCache') {
        ScriptApp.deleteTrigger(trigger);
        deletedCount++;
      }
    });
    
    return "Auto cache clear stopped. Deleted ${deletedCount} trigger(s).";
  } catch (error) {
    return "Error stopping auto clear: " + error.toString();
  }
};

function autoClearCache() {
  try {
    CacheService.getDocumentCache().removeAll();
    console.log("Cache cleared automatically at: " + new Date());
  } catch (error) {
    console.error("Auto cache clear error: " + error.toString());
  }
}

const CHECK_AUTO_CLEAR_STATUS = () => {
  try {
    const triggers = ScriptApp.getProjectTriggers();
    const autoClearTriggers = triggers.filter(trigger => 
      trigger.getHandlerFunction() === 'autoClearCache'
    );
    
    if (autoClearTriggers.length > 0) {
      return "Auto clear is ACTIVE. Found ${autoClearTriggers.length} trigger(s).";
    } else {
      return "Auto clear is INACTIVE. Use SETUP_AUTO_CLEAR_CACHE() to start.";
    }
  } catch (error) {
    return "Error checking status: " + error.toString();
  }
};
/**
 * Calculate the travel time between two locations
 * on Google Maps.
 *
 * =GOOGLEMAPS_DURATION("NY 10005", "Hoboken NJ", "walking")
 *
 * @param {String} origin The address of starting point
 * @param {String} destination The address of destination
 * @param {String} mode The mode of travel (driving, walking, bicycling or transit)
 * @return {String} The time in minutes
 * @customFunction
 */
const GOOGLEMAPS_DURATION = (origin, destination, mode = "driving") => {
  if (!origin || !destination) {
    throw new Error("No address specified!");
  }
  if (origin.map) {
    return origin.map(DISTANCE);
  }
  const key = ["duration", origin, destination, mode].join(",");
  const value = getCache(key);
  if (value !== null) return value;
  const { routes: [data] = [] } = Maps.newDirectionFinder()
    .setOrigin(origin)
    .setDestination(destination)
    .setMode(mode)
    .getDirections();
  if (!data) {
    throw new Error("No route found!");
  }
  const { legs: [{ duration: { text: time } } = {}] = [] } = data;
  setCache(key, time);
  return time;
};

/**
 * Calculate the distance between two
 * locations on Google Maps.
 *
 * =GOOGLEMAPS_DISTANCE("NY 10005", "Hoboken NJ", "walking")
 *
 * @param {String} origin The address of starting point
 * @param {String} destination The address of destination
 * @param {String} mode The mode of travel (driving, walking, bicycling or transit)
 * @return {String} The distance in miles
 * @customFunction
 */
const GOOGLEMAPS_DISTANCE = (origin, destination, mode = "driving") => {
  if (!origin || !destination) {
    throw new Error("No address specified!");
  }
  if (origin.map) {
    return origin.map(DISTANCE);
  }
  const key = ["distance", origin, destination, mode].join(",");
  const value = getCache(key);
  if (value !== null) return value;

  const { routes: [data] = [] } = Maps.newDirectionFinder()
    .setOrigin(origin)
    .setDestination(destination)
    .setMode(mode)
    .getDirections();
  if (!data) {
    throw new Error("No route found!");
  }
  const { legs: [{ distance: { text: distance } } = {}] = [] } = data;
  setCache(key, distance);

  return distance;
};

/**
 * Get the latitude and longitude of any
 * address on Google Maps.
 *
 * =GOOGLEMAPS_LATLONG("10 Hanover Square, NY")
 *
 * @param {String} address The address to lookup.
 * @return {String} The latitude and longitude of the address.
 * @customFunction
 */
const GOOGLEMAPS_LATLONG = (address) => {
  if (!address) {
    throw new Error("No address specified!");
  }
  if (address.map) {
    return address.map(LATLONG);
  }
  const key = ["latlong", address].join(",");
  const value = getCache(key);
  if (value !== null) return value;

  const { results: [data = null] = [] } = Maps.newGeocoder().geocode(address);
  if (data === null) {
    throw new Error("Address not found!");
  }
  const { geometry: { location: { lat, lng } } = {} } = data;
  const answer = `${lat}, ${lng}`;
  setCache(key, answer);
  return answer;
};

/**
 * Get the full address of any zip code or
 * partial address on Google Maps.
 *
 * =GOOGLEMAPS_ADDRESS("10005")
 *
 * @param {String} address The zip code or partial address to lookup.
 * @return {String} The full address from Google Maps
 * @customFunction
 */
const GOOGLEMAPS_ADDRESS = (address) => {
  if (!address) {
    throw new Error("No address specified!");
  }
  if (address.map) {
    return address.map(LATLONG);
  }
  const key = ["address", address].join(",");
  const value = getCache(key);
  if (value !== null) return value;

  const { results: [data = null] = [] } = Maps.newGeocoder().geocode(address);
  if (data === null) {
    throw new Error("Address not found!");
  }
  const { formatted_address } = data;
  setCache(key, formatted_address);
  return formatted_address;
};

/**
 * Use Reverse Geocoding to get the address of
 * a point location (latitude, longitude) on Google Maps.
 *
 * =GOOGLEMAPS_REVERSEGEOCODE(latitude, longitude)
 *
 * @param {String} latitude The latitude to lookup.
 * @param {String} longitude The longitude to lookup.
 * @return {String} The postal address of the point.
 * @customFunction
 */

const GOOGLEMAPS_REVERSEGEOCODE = (latitude, longitude) => {
  if (!latitude) {
    throw new Error("No latitude specified!");
  }
  if (!longitude) {
    throw new Error("No longitude specified!");
  }
  const key = ["reverse", latitude, longitude].join(",");
  const value = getCache(key);
  if (value !== null) return value;

  const { results: [data = {}] = [] } = Maps.newGeocoder().reverseGeocode(
    latitude,
    longitude
  );
  const { formatted_address } = data;
  setCache(key, formatted_address);
  return formatted_address;
};

/**
 * Get the country name of an address on Google Maps.
 *
 * =GOOGLEMAPS_COUNTRY("10 Hanover Square, NY")
 *
 * @param {String} address The address to lookup.
 * @return {String} The country of the address.
 * @customFunction
 */
const GOOGLEMAPS_COUNTRY = (address) => {
  if (!address) {
    throw new Error("No address specified!");
  }
  if (address.map) {
    return address.map(COUNTRY);
  }

  const key = ["country", address].join(",");
  const value = getCache(key);
  if (value !== null) return value;

  const { results: [data = null] = [] } = Maps.newGeocoder().geocode(address);
  if (data === null) {
    throw new Error("Address not found!");
  }
  const [{ short_name, long_name } = {}] = data.address_components.filter(
    ({ types: [level] }) => {
      return level === "country";
    }
  );
  if (!short_name) {
    throw new Error("Country not found!");
  }
  const answer = `${long_name} (${short_name})`;
  setCache(key, answer);
  return answer;
};

/**
 * Find the driving direction between two
 * locations on Google Maps.
 *
 * =GOOGLEMAPS_DIRECTIONS("NY 10005", "Hoboken NJ", "walking")
 *
 * @param {String} origin The address of starting point
 * @param {String} destination The address of destination
 * @param {String} mode The mode of travel (driving, walking, bicycling or transit)
 * @return {String} The driving direction
 * @customFunction
 */
const GOOGLEMAPS_DIRECTIONS = (origin, destination, mode = "driving") => {
  if (!origin || !destination) {
    throw new Error("No address specified!");
  }
  const key = ["directions", origin, destination, mode].join(",");
  const value = getCache(key);
  if (value !== null) return value;

  const { routes = [] } = Maps.newDirectionFinder()
    .setOrigin(origin)
    .setDestination(destination)
    .setMode(mode)
    .getDirections();
  if (!routes.length) {
    throw new Error("No route found!");
  }
  const directions = routes
    .map(({ legs }) => {
      return legs.map(({ steps }) => {
        return steps.map((step) => {
          return step.html_instructions
            .replace("><", "> <")
            .replace(/<[^>]+>/g, "");
        });
      });
    })
    .join(", ");
  setCache(key, directions);
  return directions;
};

function getMRTShortestDistance(stationA, stationB) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("MRT Distance");
  const data = sheet.getDataRange().getValues();

  const graph = {};

  // Build the graph from table
  for (let i = 1; i < data.length; i++) {
    const from = data[i][0].toString().toUpperCase();
    const to = data[i][1].toString().toUpperCase();
    const distance = parseFloat(data[i][2]);

    if (!graph[from]) graph[from] = {};
    if (!graph[to]) graph[to] = {};

    graph[from][to] = distance;
    graph[to][from] = distance;
  }

  // Dijkstra
  const start = stationA.toUpperCase();
  const end = stationB.toUpperCase();
  const distances = {};
  const visited = {};
  const queue = [];

  for (let node in graph) {
    distances[node] = Infinity;
    visited[node] = false;
  }

  distances[start] = 0;
  queue.push([start, 0]);

  while (queue.length > 0) {
    queue.sort((a, b) => a[1] - b[1]);
    const [current, dist] = queue.shift();

    if (visited[current]) continue;
    visited[current] = true;

    for (let neighbor in graph[current]) {
      const newDist = dist + graph[current][neighbor];
      if (newDist < distances[neighbor]) {
        distances[neighbor] = newDist;
        queue.push([neighbor, newDist]);
      }
    }
  }

  const result = distances[end];
  return result === Infinity ? "No connection found" : result;
}

function getKRLShortestDistance(stationA, stationB) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("KRL Distance");
  const data = sheet.getDataRange().getValues();

  const graph = {};

  // Build the graph from table
  for (let i = 1; i < data.length; i++) {
    const from = data[i][0].toString().toUpperCase();
    const to = data[i][1].toString().toUpperCase();
    const distance = parseFloat(data[i][2]);

    if (!graph[from]) graph[from] = {};
    if (!graph[to]) graph[to] = {};

    graph[from][to] = distance;
    graph[to][from] = distance;
  }

  // Dijkstra
  const start = stationA.toUpperCase();
  const end = stationB.toUpperCase();
  const distances = {};
  const visited = {};
  const queue = [];

  for (let node in graph) {
    distances[node] = Infinity;
    visited[node] = false;
  }

  distances[start] = 0;
  queue.push([start, 0]);

  while (queue.length > 0) {
    queue.sort((a, b) => a[1] - b[1]);
    const [current, dist] = queue.shift();

    if (visited[current]) continue;
    visited[current] = true;

    for (let neighbor in graph[current]) {
      const newDist = dist + graph[current][neighbor];
      if (newDist < distances[neighbor]) {
        distances[neighbor] = newDist;
        queue.push([neighbor, newDist]);
      }
    }
  }

  const result = distances[end];
  return result === Infinity ? "No connection found" : result;
}

function getLRTShortestDistance(stationA, stationB) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("LRT Distance");
  const data = sheet.getDataRange().getValues();

  const graph = {};

  // Build the graph from table
  for (let i = 1; i < data.length; i++) {
    const from = data[i][0].toString().toUpperCase();
    const to = data[i][1].toString().toUpperCase();
    const distance = parseFloat(data[i][2]);

    if (!graph[from]) graph[from] = {};
    if (!graph[to]) graph[to] = {};

    graph[from][to] = distance;
    graph[to][from] = distance;
  }

  // Dijkstra
  const start = stationA.toUpperCase();
  const end = stationB.toUpperCase();
  const distances = {};
  const visited = {};
  const queue = [];

  for (let node in graph) {
    distances[node] = Infinity;
    visited[node] = false;
  }

  distances[start] = 0;
  queue.push([start, 0]);

  while (queue.length > 0) {
    queue.sort((a, b) => a[1] - b[1]);
    const [current, dist] = queue.shift();

    if (visited[current]) continue;
    visited[current] = true;

    for (let neighbor in graph[current]) {
      const newDist = dist + graph[current][neighbor];
      if (newDist < distances[neighbor]) {
        distances[neighbor] = newDist;
        queue.push([neighbor, newDist]);
      }
    }
  }

  const result = distances[end];
  return result === Infinity ? "No connection found" : result;
}
function getTrainShortestDistance(stationA, stationB) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Train Distance");
  const data = sheet.getDataRange().getValues();

  const graph = {};

  // Build the graph from table
  for (let i = 1; i < data.length; i++) {
    const from = data[i][0].toString().toUpperCase();
    const to = data[i][1].toString().toUpperCase();
    const distance = parseFloat(data[i][2]);

    if (!graph[from]) graph[from] = {};
    if (!graph[to]) graph[to] = {};

    graph[from][to] = distance;
    graph[to][from] = distance;
  }

  // Dijkstra
  const start = stationA.toUpperCase();
  const end = stationB.toUpperCase();
  const distances = {};
  const visited = {};
  const queue = [];

  for (let node in graph) {
    distances[node] = Infinity;
    visited[node] = false;
  }

  distances[start] = 0;
  queue.push([start, 0]);

  while (queue.length > 0) {
    queue.sort((a, b) => a[1] - b[1]);
    const [current, dist] = queue.shift();

    if (visited[current]) continue;
    visited[current] = true;

    for (let neighbor in graph[current]) {
      const newDist = dist + graph[current][neighbor];
      if (newDist < distances[neighbor]) {
        distances[neighbor] = newDist;
        queue.push([neighbor, newDist]);
      }
    }
  }

  const result = distances[end];
  return result === Infinity ? "No connection found" : result;
}