
window.typeDirectory = {
    types: [],
    loading: false,
    loaded: false,
    error: null,
    loadPromise: null,

    async load() {
        // Avoid duplicate simultaneous database requests.
        if (this.loadPromise) {
            return this.loadPromise;
        }

        const client = window.supabaseClient;

        if (!client) {
            throw new Error("Supabase client is not initialised.");
        }

        this.loading = true;
        this.error = null;
        this.render();

        this.loadPromise = (async () => {
            try {
                const [
                    { data: types, error: typesError },
                    { data: definitions, error: definitionsError },
                    { data: relationships, error: relationshipsError }
                ] = await Promise.all([
                    client
                        .from("types")
                        .select("id, name, description, category, created_at")
                        .order("name"),

                    client
                        .from("type_definitions")
                        .select("type_id, definition, definition_format"),

                    client
                        .from("type_relationships")
                        .select("supertype_id, subtype_id")
                ]);

                if (typesError) throw typesError;
                if (definitionsError) throw definitionsError;
                if (relationshipsError) throw relationshipsError;

                this.types = (types || []).map(type => ({
                    ...type,

                    definition: (definitions || []).find(
                        item => item.type_id === type.id
                    )?.definition ?? null,

                    relationships: (relationships || [])
                        .filter(item => item.subtype_id === type.id)
                        .map(item => item.supertype_id)
                }));

                this.loaded = true;
                this.error = null;

                console.log(
                    "Shared type directory loaded:",
                    this.types
                );

                // Notify script.js that types are ready.
                window.dispatchEvent(
                    new CustomEvent("type-directory-loaded", {
                        detail: {
                            types: this.types
                        }
                    })
                );

                return this.types;

            } catch (error) {
                this.error = error;
                this.loaded = false;
                this.types = [];

                console.error(
                    "Failed to load shared types:",
                    error
                );

                window.dispatchEvent(
                    new CustomEvent("type-directory-error", {
                        detail: { error }
                    })
                );

                throw error;

            } finally {
                this.loading = false;
                this.loadPromise = null;
                this.render();
            }
        })();

        return this.loadPromise;
    },

    async ready() {
        if (this.loaded) {
            return this.types;
        }

        return this.load();
    },

    render() {
        const container = document.getElementById(
            "typeDirectoryList"
        );

        const status = document.getElementById(
            "typeDirectoryStatus"
        );

        if (!container || !status) {
            return;
        }

        if (this.loading) {
            status.textContent = "Loading shared types...";
            container.replaceChildren();
            return;
        }

        if (this.error) {
            status.textContent =
                "Unable to load shared types. Please try again.";

            container.replaceChildren();
            return;
        }

        if (!this.types.length) {
            status.textContent =
                "No types are currently available.";

            container.replaceChildren();
            return;
        }

        status.textContent =
            `${this.types.length} shared types available.`;

        container.replaceChildren();

        this.types.forEach(type => {
            const card = document.createElement("div");
            card.className = "directory-type";

            const heading = document.createElement("h3");
            heading.textContent = type.name;

            const category = document.createElement("span");
            category.className = "type-category";
            category.textContent = type.category;

            const description = document.createElement("p");
            description.textContent =
                type.description || "No description available.";

            const definition = document.createElement("code");
            definition.textContent = type.definition
                ? JSON.stringify(type.definition)
                : "No definition available.";

            card.append(
                heading,
                category,
                description,
                definition
            );

            container.appendChild(card);
        });
    },

    async refresh() {
        const button = document.getElementById(
            "refreshTypesBtn"
        );

        if (button) {
            button.disabled = true;
        }

        try {
            return await this.load();

        } catch (error) {
            console.error(
                "Type directory refresh failed:",
                error
            );

            throw error;

        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    }
};


// Initialise after the HTML has loaded.
document.addEventListener("DOMContentLoaded", async () => {

    const button = document.getElementById(
        "refreshTypesBtn"
    );

    if (button) {
        button.addEventListener("click", async () => {
            try {
                await window.typeDirectory.refresh();
            } catch (error) {
                console.error(error);
            }
        });
    }

    // Load the shared types when the page starts.
    try {
        await window.typeDirectory.refresh();

    } catch (error) {
        console.error(
            "Initial type directory load failed:",
            error
        );
    }
});
