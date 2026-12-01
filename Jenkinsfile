/*
 * TaskFlow frontend: CI/CD pipeline
 *
 * Builds, tests and deploys the frontend as an nginx container on the Debian VPS
 * that runs this Jenkins agent:
 *
 *   Prepare -> Test -> Build image -> Deploy -> Health check -> Clean up
 *
 * If the new container crashes or never becomes healthy, the image that was
 * running before this build is redeployed automatically.
 *
 * One-time setup (see README, "Deploy with Docker and Jenkins"):
 *   - Docker Engine on the VPS, with the `jenkins` user in the `docker` group.
 *   - A Jenkins credential of kind "Secret file" with ID `taskflow-frontend-env`
 *     that holds the production .env file (VITE_API_URL at minimum).
 *
 * Vite compiles VITE_* values into the bundle, so the .env is used by
 * `docker build`, not by `docker run`. After editing the credential, run this
 * job again to publish the new values.
 */

pipeline {
    agent any

    parameters {
        booleanParam(name: 'RUN_TESTS', defaultValue: true,
                     description: 'Run the typecheck and unit tests before building the release image.')
    }

    options {
        disableConcurrentBuilds()                       // two deploys must never race on one container
        buildDiscarder(logRotator(numToKeepStr: '20'))
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        // Application
        APP_NAME       = 'taskflow-frontend'   // image repository and container name
        CONTAINER_PORT = '8080'                // nginx listens here inside the container (unprivileged, so not 80)
        HOST_PORT      = '3000'                // port published on the VPS: http://<vps-ip>:3000
                                               // (8080 is Jenkins' default port, 8889 is the backend)
        BIND_ADDRESS   = '0.0.0.0'             // set to 127.0.0.1 once a reverse proxy (nginx/Caddy) fronts the site

        // Jenkins credential (kind: Secret file) holding the production .env, used at build time
        ENV_FILE_CREDENTIALS_ID = 'taskflow-frontend-env'

        // Deploy behaviour
        HEALTH_TIMEOUT_SECONDS = '60'
        IMAGES_TO_KEEP         = '3'           // recent release images kept for manual rollback

        DOCKER_BUILDKIT = '1'                  // required for build secrets
    }

    stages {
        stage('Prepare') {
            steps {
                script {
                    env.GIT_SHA   = sh(returnStdout: true, script: 'git rev-parse HEAD').trim()
                    env.IMAGE_TAG = "${env.BUILD_NUMBER}-" + sh(returnStdout: true, script: 'git rev-parse --short=7 HEAD').trim()
                    env.IMAGE_REF = "${env.APP_NAME}:${env.IMAGE_TAG}"
                }
                sh 'docker version --format "Docker engine {{.Server.Version}}"'
                validateEnvFile()
                echo "Release image: ${env.IMAGE_REF}"
            }
        }

        stage('Test') {
            when { expression { params.RUN_TESTS } }
            steps {
                sh 'docker build --pull --target test .'
            }
        }

        stage('Build image') {
            steps {
                withCredentials([file(credentialsId: env.ENV_FILE_CREDENTIALS_ID, variable: 'APP_ENV_FILE')]) {
                    // The .env is mounted only while `npm run build` runs. Its checksum is a
                    // build arg because BuildKit ignores secret contents when reusing cached
                    // steps: without it, a credential edit could ship a bundle with old values.
                    sh '''
                        docker build \
                            --pull \
                            --target runtime \
                            --secret id=frontend_env,src="$APP_ENV_FILE" \
                            --build-arg ENV_FILE_SHA256="$(sha256sum "$APP_ENV_FILE" | cut -d ' ' -f 1)" \
                            --label "org.opencontainers.image.revision=$GIT_SHA" \
                            --label "org.opencontainers.image.version=$IMAGE_TAG" \
                            --label "org.opencontainers.image.created=$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
                            --tag "$IMAGE_REF" \
                            --tag "$APP_NAME:latest" \
                            .
                    '''
                }
            }
        }

        stage('Deploy') {
            steps {
                script {
                    // Remember the running release so it can be restored if this one fails.
                    env.PREVIOUS_IMAGE_ID = sh(returnStdout: true, script: '''
                        docker container inspect --format '{{.Image}}' "$APP_NAME" 2>/dev/null || true
                    ''').trim()
                    env.ROLLBACK_ON_FAILURE = 'true'

                    removeContainer()
                    runContainer(env.IMAGE_REF)
                }
            }
        }

        stage('Health check') {
            steps {
                script {
                    if (!waitUntilHealthy()) {
                        error("${env.APP_NAME} did not become healthy within ${env.HEALTH_TIMEOUT_SECONDS}s")
                    }
                    // The new release is live: later failures (e.g. cleanup) must not roll it back.
                    env.ROLLBACK_ON_FAILURE = 'false'
                }
            }
        }

        stage('Clean up') {
            steps {
                sh '''
                    echo "Removing old release images (keeping the newest $IMAGES_TO_KEEP)"
                    docker image ls "$APP_NAME" --format '{{.Tag}}' \
                        | grep -Ev '^(latest|<none>)$' \
                        | tail -n +$((IMAGES_TO_KEEP + 1)) \
                        | xargs -r -I{} docker image rm "$APP_NAME:{}" || true

                    echo "Removing dangling images from previous builds of this app"
                    docker image prune --force --filter "label=org.opencontainers.image.title=$APP_NAME"

                    echo "Removing build cache older than 7 days"
                    docker builder prune --force --filter until=168h
                '''
            }
        }
    }

    post {
        success {
            echo "Deployed ${env.IMAGE_REF} on ${env.BIND_ADDRESS}:${env.HOST_PORT}"
        }
        unsuccessful {   // failed or aborted (e.g. by the timeout)
            script {
                if (env.ROLLBACK_ON_FAILURE == 'true') {
                    sh 'docker container logs --tail 100 "$APP_NAME" 2>&1 || true'
                    rollback()
                }
            }
        }
    }
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/**
 * Fails fast, before any build work, if the production .env is unusable.
 * Prints variable names only, never values.
 */
def validateEnvFile() {
    withCredentials([file(credentialsId: env.ENV_FILE_CREDENTIALS_ID, variable: 'APP_ENV_FILE')]) {
        sh '''
            set +x
            if [ ! -s "$APP_ENV_FILE" ]; then
                echo "ERROR: credential '$ENV_FILE_CREDENTIALS_ID' is empty."
                exit 1
            fi

            # vite.config.js refuses to build for production without it.
            if ! tr -d '\\r' < "$APP_ENV_FILE" | grep -Eq '^VITE_API_URL=.+'; then
                echo "ERROR: VITE_API_URL must be set in the .env file (the backend origin, e.g. https://api.example.com)."
                exit 1
            fi

            # VITE_* values are shipped to every browser. Flag names that look like secrets.
            exposed=$(grep -oE '^VITE_[A-Za-z0-9_]*(SECRET|TOKEN|PASSWORD|PRIVATE)[A-Za-z0-9_]*' "$APP_ENV_FILE" || true)
            if [ -n "$exposed" ]; then
                echo "WARNING: these variables will be publicly readable in the browser bundle:"
                echo "$exposed"
            fi
        '''
    }
}

/** Gracefully stops and removes the app container, if one exists. */
def removeContainer() {
    sh '''
        if docker container inspect "$APP_NAME" >/dev/null 2>&1; then
            echo "Stopping and removing container $APP_NAME"
            docker container stop --time 20 "$APP_NAME" >/dev/null || true
            docker container rm "$APP_NAME" >/dev/null
        fi
    '''
}

/**
 * Starts the app container from the given image reference or ID.
 * nginx only reads the bundle, so the container runs with a read-only root
 * filesystem (writable /tmp for its pid and temp files) and no capabilities.
 */
def runContainer(String image) {
    withEnv(["RUN_IMAGE=${image}"]) {
        sh '''
            echo "Starting container $APP_NAME from $RUN_IMAGE"
            docker container run --detach \
                --name "$APP_NAME" \
                --restart unless-stopped \
                --publish "$BIND_ADDRESS:$HOST_PORT:$CONTAINER_PORT" \
                --read-only \
                --tmpfs /tmp \
                --cap-drop ALL \
                --security-opt no-new-privileges \
                --log-opt max-size=10m \
                --log-opt max-file=3 \
                "$RUN_IMAGE"
        '''
    }
}

/**
 * Polls nginx inside the container until it serves /healthz and both apps'
 * entry pages, or the timeout expires. Fails immediately if the container
 * exits or restarts (e.g. an invalid nginx config).
 */
boolean waitUntilHealthy() {
    int status = sh(returnStatus: true, script: '''
        set +x
        probe() {
            docker container exec "$APP_NAME" wget -q --spider -T 4 "http://127.0.0.1:$CONTAINER_PORT$1" 2>/dev/null
        }

        deadline=$(( $(date +%s) + HEALTH_TIMEOUT_SECONDS ))
        while [ "$(date +%s)" -lt "$deadline" ]; do
            state=$(docker container inspect --format '{{.State.Status}}/{{.RestartCount}}' "$APP_NAME" 2>/dev/null || echo missing)
            if [ "$state" != "running/0" ]; then
                echo "Container is not running cleanly (status/restarts: $state)"
                exit 1
            fi
            if probe /healthz && probe / && probe /cash-bank/; then
                echo "$APP_NAME is healthy"
                exit 0
            fi
            sleep 2
        done
        echo "Timed out after ${HEALTH_TIMEOUT_SECONDS}s waiting for /healthz, / and /cash-bank/"
        exit 1
    ''')
    return status == 0
}

/** Redeploys the image that was running before this build started. */
def rollback() {
    if (!env.PREVIOUS_IMAGE_ID) {
        echo 'Rollback skipped: no container was running before this deploy.'
        return
    }
    echo "Rolling back to the previous image ${env.PREVIOUS_IMAGE_ID}"
    removeContainer()
    runContainer(env.PREVIOUS_IMAGE_ID)
    if (waitUntilHealthy()) {
        echo 'Rollback succeeded: the previous release is serving again.'
    } else {
        echo 'Rollback FAILED: the previous release is unhealthy too. Check the container logs on the VPS.'
    }
}
