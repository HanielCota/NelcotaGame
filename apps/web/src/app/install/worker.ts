import { openGame } from "./navigation";

// This entry runs in a service worker. The rest of the page uses the window's DOM types.
declare const self: {
  location: Location;
  addEventListener: (
    type: "fetch",
    listen: (event: {
      request: Request;
      respondWith: (response: Promise<Response>) => void;
    }) => void,
  ) => void;
};

self.addEventListener("fetch", (event) => {
  const response = openGame(event.request, self.location.origin);

  if (response !== null) {
    event.respondWith(response);
  }
});
