# Rate limits

Requests to Wikimedia APIs are limited to specific numbers of requests within a given time period. Rate limits protect Wikimedia infrastructure and ensure fair access for all clients.

## Best practices

To avoid unexpected rate limits, follow these best practices:

- Identify requests using a User-Agent header that includes your contact information.
- Limit the number of concurrent requests to three or fewer.
- If you receive a 429 Too Many Requests response, inspect the Retry-After HTTP header, and wait the specified amount of time before retrying the request.
- If you're authenticating using a personal API token or bot password, make sure your client returns cookies set by the server.
- Follow any additional guidelines in the API's reference documentation.

## Limits

Rate limits are based on the client's identity and method of access.

<table style="border-collapse: collapse;">
  <thead>
    <tr>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Group</th>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Description</th>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Limit (requests per minute)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td rowspan="2" style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Unidentified</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests with no identifying characteristics other than IP address</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">10</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests made from a web browser by an unauthenticated user</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
    <tr>
      <td rowspan="2" style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">User-Agent only</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Unauthenticated requests with a compliant User-Agent header</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests from third-party MediaWiki wikis</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
    <tr>
      <td rowspan="4" style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated requests from users who are new or have few edits</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated requests from users who are established editors</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">2000</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated requests from users with extended global rights</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Exempt</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated requests from bots accounts with a bot flag on any wiki</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Exempt</td>
    </tr>
    <tr>
      <td style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Wikimedia Cloud Services</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Server-side requests from Wikimedia Cloud Services with a compliant User-Agent</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Exempt</td>
    </tr>
    <tr>
      <td style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Known client</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests from clients granted an exemption by the Wikimedia Foundation</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Exempt</td>
    </tr>
  </tbody>
</table>

::callout
Clients that are exempt from rate limits are still subject to operational rate limits and the robot policy. [Learn more on Wikitech.](https://wikitech.wikimedia.org/wiki/External_request_limits)
::

### User-Agent headers

Include a User-Agent header in your requests to identify your app and allow system administrators to contact you if a problem arises. [Learn more about User-Agent headers.](/apis/requests#identify-requests-with-a-user-agent)

### Third-party wikis

This rate limit apples to wikis outside of Wikimedia that use the MediaWiki software. [For example, learn about the InstantCommons feature.](https://www.mediawiki.org/wiki/Special:MyLanguage/InstantCommons)

### Authentication and user rights

Authenticated requests receive higher rate limits. [Learn how to authenticate with OAuth.](/apis/authentication)

Specific rate limits for authenticated requests are based on the permissions of the authenticated account, including user accounts and bot accounts. Users with extended global rights, such as stewards, and bot [Learn more about user rights for Wikimedia accounts.](https://www.mediawiki.org/wiki/Special:MyLanguage/Help:User_rights_and_groups)

### Wikimedia Cloud Services

Wikimedia Cloud Services provides free hosting for community tools and bots through Toolforge and other services. [Learn more about Wikimedia Cloud Services.](https://wikitech.wikimedia.org/wiki/Help:Cloud_Services_introduction)

### Rate limits for actions

In addition to limits based on client identity, actions (such as editing pages, moving pages, and uploading files) are rate limited to prevent vandalism and other harmful behaviors. Limits for actions depend on the status of the user account and on the policy of the individual wiki. For example, most Wikimedia projects limit logged-out users to eight edits per minute. [Learn more about limits for actions.](https://www.mediawiki.org/wiki/Special:MyLanguage/Manual:Rate_limits)

## Special rate limits

These Wikimedia APIs enforce rate limits that are specific to that API.

### Lift Wing API

[Read the API reference (link TBD)]()

<table style="border-collapse: collapse;">
  <thead>
    <tr>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Group</th>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Description</th>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Limit (requests per hour)</th>
      <th style="border: 1px solid #eaecf0; padding: 4px 8px;">Limit (requests per second)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td rowspan="2" style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Unidentified</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests with no identifying characteristics other than IP address</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">50,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">15</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests made from a web browser by an unauthenticated user</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">50,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">50</td>
    </tr>
    <tr>
      <td style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">User-Agent only</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Unauthenticated requests with a compliant User-Agent header</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">50,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">15</td>
    </tr>
    <tr>
      <td rowspan="2" style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated requests from users</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">100,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">100</td>
    </tr>
    <tr>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Authenticated requests from bots accounts with a bot flag on any wiki</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
    <tr>
      <td style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Wikimedia Cloud Services</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Server-side requests from Wikimedia Cloud Services with a compliant User-Agent</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
    <tr>
      <td style="vertical-align: top; border: 1px solid #eaecf0; padding: 4px 8px;">Known client</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">Requests from clients granted an exemption by the Wikimedia Foundation</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200,000</td>
      <td style="border: 1px solid #eaecf0; padding: 4px 8px;">200</td>
    </tr>
  </tbody>
</table>

## Errors

When a client exceeds a rate limit, the gateway responds with HTTP status code 429 (Too Many Requests). Other components involved in handling the request may also respond with status 429 when per-client limits are exceeded, or with status 503 (Service Unavailable) when a backend system such as a database server is overloaded.

Responses with status code 429 or 503 typically also have the Retry-After header set, indicating how long the client should wait until it retries the request. If no such header is present, clients should wait at least five seconds, or implement exponential back-off. [Learn about exponential backoff on Wikipedia.](https://en.wikipedia.org/wiki/Exponential_backoff)

## High-volume access

To get higher rate limits, community members can take these actions:

- Authenticate using the OAuth authorization code flow or client credentials flow. [Learn more about authentication.](/apis/authentication)
- Request the bot flag from your local wiki community. [Learn more about the bot flag.](https://www.mediawiki.org/wiki/Special:MyLanguage/Manual:Bots)
- Run your client in Toolforge or another Wikimedia Cloud Service. [Learn more about Wikimedia Cloud Services.](https://wikitech.wikimedia.org/wiki/Help:Cloud_Services_introduction)

For commercial use, Wikimedia Enterprise offers high-volume API access to Wikimedia content and data. [Learn more about Wikimedia Enterprise.](https://enterprise.wikimedia.com/)

## Resources

- [Contact the Wikimedia Foundation to get help with access for bots](https://wikitech.wikimedia.org/wiki/Bot_traffic)
- [Robot policy](https://wikitech.wikimedia.org/wiki/Robot_policy)
- [Frequently asked questions about Wikimedia API rate limits](https://www.mediawiki.org/wiki/Special:MyLanguage/Wikimedia_APIs/Rate_limits/FAQ)
- [Technical overview of rate limiting in Wikimedia infrastructure](https://wikitech.wikimedia.org/wiki/External_request_limits)
