const devopsNotes = {
  "devops/compose-generator": {
    heading: "Connect services on the Compose network",
    text: "Set DATABASE_URL to use db as the database host when connecting from the app container. Turn off Publish Data Ports if only other containers need access. Published database and Redis ports bind to the local loopback interface.",
  },
  "devops/compose-validator": {
    heading: "Trace a missing service dependency",
    text: "Check the service names listed in the report against each depends_on entry. The validator reads list and mapping forms and distinguishes optional dependencies. Supply one Compose document with the referenced services included.",
  },
  "devops/container-image-parser": {
    heading: "Separate a registry port from an image tag",
    text: "In localhost:5000/team/api:v2, the first colon introduces the registry port and the last one introduces the tag. A reference pinned only by digest keeps that digest without adding a latest tag.",
  },
  "devops/dockerfile-generator": {
    heading: "Match the template to your build output",
    text: "Leave Version blank for a runtime-specific example. The Node template expects a build script and a dist/index.js entry point. Check the lockfile, artifact path and listening port against your own project before building.",
  },
  "devops/dockerfile-linter": {
    heading: "Read warnings across continued instructions",
    text: "A RUN instruction split with backslashes is checked as one command. The reported line points to its beginning. In multistage files, the linter distinguishes a named build stage from an untagged base image.",
  },
  "devops/helm-values-generator": {
    heading: "Keep a numeric-looking tag intact",
    text: "An image tag such as 1.20 needs to remain a string so the trailing zero survives YAML parsing. Compare the generated repository and tag keys with the names your chart templates actually read.",
  },
  "devops/k8s-yaml-generator": {
    heading: "Pair a Deployment with its Service",
    text: "Generate both resources with the same name, namespace and port. The Service selector uses the Deployment’s app label. Set Probe Path to an endpoint that responds successfully once your container is ready.",
  },
  "devops/k8s-yaml-validator": {
    heading: "Check manifests together without mixing fields",
    text: "Separate resources with a line containing three hyphens. Each document gets its own report, so a container name cannot fill in missing resource metadata. Check selector mismatches before investigating why a workload has no matching pods.",
  },
};
export default devopsNotes;
