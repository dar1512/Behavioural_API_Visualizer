
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("typeSubmissionForm");
    const baseSelect = document.getElementById("newTypeBase");
    const minimumInput = document.getElementById("newTypeMinimum");
    const maximumInput = document.getElementById("newTypeMaximum");
    const submitButton = document.getElementById("submitTypeBtn");
    const status = document.getElementById("typeSubmissionStatus");

    if (
        !form ||
        !baseSelect ||
        !minimumInput ||
        !maximumInput ||
        !submitButton ||
        !status
    ) {
        console.error("Type submission form elements are missing.");
        return;
    }

    function updateBoundaryOptions() {
        const isString = baseSelect.value === "string";
        const isInteger = baseSelect.value === "int";

        minimumInput.step = isInteger || isString ? "1" : "any";
        maximumInput.step = isInteger || isString ? "1" : "any";

        minimumInput.min = isString ? "0" : "";
        maximumInput.min = isString ? "0" : "";

        minimumInput.max = isString ? "10000" : "";
        maximumInput.max = isString ? "10000" : "";

        minimumInput.placeholder = isString
            ? "Optional minimum length"
            : "Optional minimum value";

        maximumInput.placeholder = isString
            ? "Optional maximum length"
            : "Optional maximum value";

        minimumInput.previousElementSibling.textContent = isString
            ? "Minimum length"
            : "Minimum value";

        maximumInput.previousElementSibling.textContent = isString
            ? "Maximum length"
            : "Maximum value";
    }

    baseSelect.addEventListener("change", updateBoundaryOptions);
    updateBoundaryOptions();

    form.addEventListener("submit", async event => {
        event.preventDefault();

        status.textContent = "";
        status.style.color = "";

        if (!window.supabaseClient) {
            status.textContent = "Supabase is not initialised.";
            status.style.color = "red";
            return;
        }

        const name = document.getElementById("newTypeName").value.trim();
        const description = document
            .getElementById("newTypeDescription")
            .value.trim();

        const base = baseSelect.value;
        const rawMinimum = minimumInput.value.trim();
        const rawMaximum = maximumInput.value.trim();

        if (!rawMinimum && !rawMaximum) {
            status.textContent =
                "Enter at least a minimum or maximum boundary.";
            status.style.color = "red";
            return;
        }

        const constraints = {};

        if (rawMinimum !== "") {
            const minimum = Number(rawMinimum);

            if (!Number.isFinite(minimum)) {
                status.textContent = "Enter a valid minimum value.";
                status.style.color = "red";
                return;
            }

            constraints[base === "string" ? "minLength" : "minimum"] =
                minimum;
        }

        if (rawMaximum !== "") {
            const maximum = Number(rawMaximum);

            if (!Number.isFinite(maximum)) {
                status.textContent = "Enter a valid maximum value.";
                status.style.color = "red";
                return;
            }

            constraints[base === "string" ? "maxLength" : "maximum"] =
                maximum;
        }

        const minimumKey = base === "string" ? "minLength" : "minimum";
        const maximumKey = base === "string" ? "maxLength" : "maximum";

        if (
            (base === "int" || base === "string") &&
            Object.values(constraints).some(
                value => !Number.isSafeInteger(value)
            )
        ) {
            status.textContent =
                "This base type requires safe integer boundaries.";
            status.style.color = "red";
            return;
        }

        if (
            base === "string" &&
            Object.values(constraints).some(
                value => value < 0 || value > 10000
            )
        ) {
            status.textContent =
                "String lengths must be between 0 and 10000.";
            status.style.color = "red";
            return;
        }

        if (
            constraints[minimumKey] !== undefined &&
            constraints[maximumKey] !== undefined &&
            constraints[minimumKey] > constraints[maximumKey]
        ) {
            status.textContent =
                "Minimum cannot be greater than maximum.";
            status.style.color = "red";
            return;
        }

        const tokenField = form.querySelector(
            '[name="cf-turnstile-response"]'
        );

        const turnstileToken = tokenField?.value;

        if (!turnstileToken) {
            status.textContent =
                "Please complete the security verification.";
            status.style.color = "red";
            return;
        }

        const definition = {
            kind: "refinement",
            base,
            constraints
        };

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
        status.textContent = "Validating your submission...";

        try {
            const { data, error } =
                await window.supabaseClient.functions.invoke(
                    "submit-type",
                    {
                        body: {
                            name,
                            description,
                            definition,
                            turnstileToken
                        }
                    }
                );

            if (error) {
                let message = "Submission failed.";

                if (error.context instanceof Response) {
                    try {
                        const responseBody =
                            await error.context.clone().json();

                        message = responseBody.error || message;
                    } catch {
                        message = error.message || message;
                    }
                } else {
                    message = error.message || message;
                }

                throw new Error(message);
            }

            if (!data || data.approved !== true) {
                throw new Error(
                    data?.error || "The submission was not approved."
                );
            }

            status.textContent =
                `${data.name} was successfully added to the shared directory.`;

            status.style.color = "green";

            form.reset();
            updateBoundaryOptions();

            if (window.turnstile) {
                window.turnstile.reset();
            }

            await window.typeDirectory.refresh();

        } catch (error) {
            console.error("Type submission failed:", error);

            status.textContent = error.message ||
                "Unable to submit the type. Please try again.";

            status.style.color = "red";

            if (window.turnstile) {
                window.turnstile.reset();
            }

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Submit Data Type";
        }
    });
});
