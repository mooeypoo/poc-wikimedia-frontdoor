# Versioning and stability

This page describes the versioning and stability policy for Wikimedia APIs. [Read the changelog.](/apis.changelog)

## Get the latest updates

The api-announce mailing list provides notifications of the latest updates and changes to Wikimedia APIs. [Subscribe to the mailing list.](https://lists.wikimedia.org/postorius/lists/mediawiki-api-announce.lists.wikimedia.org/)

## API versions

Wikimedia APIs are versioned using a version number in the path (for example: `/v1/`).

### v1+

Following the principles of semantic versioning, the version number is incremented when an endpoint is changed in a backwards-incompatible way, such as removing a response property or adding a required parameter. Within a major version, the API may change in backwards-compatible ways, such as adding a response property or an optional request parameter.

### v0

APIs with `/v0/` in the path are unstable and may change in backwards-incompatible ways without notice.

## API statuses

Each API has a status that indicates the API's stability.

### Preferred

Example route: `/v1/endpoint-path`

APIs without a status in the path are part of the preferred group. Preferred APIs are designed for long-term stability and are recommended for new integrations. The stability of preferred APIs is defined by the version number based on the versioning policy. 

### Beta

Example route: `/v1-beta/endpoint-path`

APIs with `beta` in the path are part of the beta group. Beta APIs are in active development and may change or be removed without notice, regardless of the version number. We recommend using beta APIs only when you want to try out the latest API functionality and don't need a stable interface.

### Internal

Example route: `/v1-internal/endpoint-path`

APIs with `internal` in the path are part of the internal group. Internal APIs are intended for use only by Wikimedia Foundation services and may change without notice, regardless of the version number. Although internal APIs are publicly available, we don't recommend using internal APIs outside of Wikimedia Foundation services.

### Restricted

Example route: `/v1-restricted/endpoint-path`

APIs with `restricted` in the path are part of the restricted group. Restricted APIs may require special access permissions. In most cases, these APIs handle sensitive information (such as personally identifiable information) or perform operationally expensive or high-risk operations. These APIs are not intended for public use.

## API deprecation

In some cases, we may need to deprecate an API to reduce maintenance costs. API deprecations are typically announced at least three months in advance using the api-announce mailing list. [Subscribe to the mailing list.](https://lists.wikimedia.org/postorius/lists/mediawiki-api-announce.lists.wikimedia.org/)
