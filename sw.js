self.addEventListener("install", event => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("push", event => {
    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch (error) {
        data = {};
    }

    let url = new URL("/", self.location.origin);

    try {
        const target = new URL(
            data.url || "/",
            self.location.origin
        );

        if (target.origin === self.location.origin) {
            url = target;
        }
    } catch (error) {}

    event.waitUntil(
        self.registration.showNotification(
            data.title || "Samandağ Pazarı",
            {
                body: data.body ||
                    "İlanınıza fotoğraf eklemek için dokunun.",
                icon: "/icon-192.png",
                badge: "/icon-192.png",
                vibrate: [200, 100, 200],
                data: {
                    url: url.href
                }
            }
        )
    );
});

self.addEventListener("notificationclick", event => {
    event.notification.close();

    event.waitUntil((async () => {
        const url = new URL(
            event.notification.data?.url || "/",
            self.location.origin
        );

        if (url.origin !== self.location.origin) {
            return;
        }

        const windows = await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        });

        for (const client of windows) {
            if (client.url === url.href) {
                return client.focus();
            }
        }

        return self.clients.openWindow(url.href);
    })());
});
