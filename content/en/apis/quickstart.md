# Quick start

Get started with Wikimedia APIs by fetching an article from Wikipedia.

## 1. Choose a project

Wikimedia APIs are organized by project (such as English Wikipedia) and API (such as the Attribution API). This guide uses English Wikipedia, but you can also use one of over 300 other Wikipedias written in their own language. You can explore available projects and APIs using the API explorer. [Try the explorer.](/explorer)

API calls to English Wikipedia use the wiki's URL as the base URL: `https://en.wikipedia.org`.

## 2. Identify your requests

Wikimedia APIs are free to use without an account, but we ask that you include contact information in your requests using an HTTP User-Agent header. This information ensures that administrators can contact you if there's a problem. [Learn more about identifying requests.](/apis/requests)

Before you start, set up a User-Agent header with your contact information, such as:
- a link to a user page on a Wikimedia wiki
- a URL for a relevant external website
- an email address

:::code-block{label="User-Agent header example"}
```http
User-Agent: Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)
```
:::

## 3. Search for articles on Wikipedia

Most Wikimedia APIs fetch content based on page titles. To find the title of a Wikipedia article, use a search endpoint to search by title or page content. This guide uses the search content endpoint to find the article about the planet Mercury. [Try it out.](/apis/reference/core#wikimedia-api-reference/GET/v1/search/page)

::::code-tabs
:::code-tab{label="curl"}
```bash
curl -H 'User-Agent: Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)' 'https://en.wikipedia.org/w/rest.php/v1/search/page?q=planet%20mercury&limit=1'
```
:::

:::code-tab{label="JavaScript"}
```javascript
const url = new URL('https://en.wikipedia.org/w/rest.php/v1/search/page')
url.searchParams.set('q', 'planet mercury')
url.searchParams.set('limit', '1')

const response = await fetch(url, {
  headers: { 'User-Agent': 'Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)' },
})

if (!response.ok) {
  throw new Error(`Search failed: ${response.status}`)
}

const { pages } = await response.json()
console.log(pages[0]?.title ?? 'No results')
```
:::

:::code-tab{label="Python"}
```python
import requests

response = requests.get(
    "https://en.wikipedia.org/w/rest.php/v1/search/page",
    params={"q": "planet mercury", "limit": 1},
    headers={"User-Agent": "Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)"},
)
response.raise_for_status()

pages = response.json()["pages"]
print(pages[0]["title"] if pages else "No results")
```
:::

:::code-tab{label="PHP"}
```php
$url = 'https://en.wikipedia.org/w/rest.php/v1/search/page?' . http_build_query([
    'q' => 'planet mercury',
    'limit' => 1,
]);

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FAILONERROR => true,
    CURLOPT_USERAGENT => 'Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)',
]);

$output = curl_exec($ch);

if ($output === false) {
    throw new RuntimeException('Search failed: ' . curl_error($ch));
}

$pages = json_decode($output, true, 512, JSON_THROW_ON_ERROR)['pages'];
echo $pages[0]['title'] ?? 'No results';
```
:::
::::

The result includes information about the article, including the title, excerpt, short description, and thumbnail image.

:::code-block{label="Response" collapse-after-line="7"}
```json
{
  "pages": [
    {
      "id": 19694,
      "key": "Mercury_(planet)",
      "title": "Mercury (planet)",
      "excerpt": "<span class=\"searchmatch\">Mercury</span> is the first <span class=\"searchmatch\">planet</span> from the Sun and the smallest in the Solar System. It is a rocky <span class=\"searchmatch\">planet</span> with a trace atmosphere and a surface gravity slightly",
      "matched_title": null,
      "anchor": null,
      "description": "First planet from the Sun",
      "thumbnail": {
        "mimetype": "image/jpeg",
        "width": 60,
        "height": 60,
        "duration": null,
        "url": "//thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Mercury_in_true_color.jpg/60px-Mercury_in_true_color.jpg?utm_source=en.wikipedia.org&utm_campaign=rest&utm_content=thumbnail"
      }
    }
  ]
}
```
:::

## 4. Fetch an article from Wikipedia

Now that you have the article title, fetch the content of the article in HTML using a page endpoint. This guide uses the get page with HTML endpoint. [Try it out.](/apis/reference/core#wikimedia-api-reference/GET/v1/page/{title}/with_html)

To format the title to use in the request, URL-encode the `key` from the search response. For example, use `Mercury_%28planet%29` for `Mercury (planet)`.

::::code-tabs
:::code-tab{label="curl"}
```bash
curl -H 'User-Agent: Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)' 'https://en.wikipedia.org/w/rest.php/v1/page/Mercury_%28planet%29/with_html'
```
:::

:::code-tab{label="JavaScript"}
```javascript
const title = 'Mercury_(planet)'

const response = await fetch(
  `https://en.wikipedia.org/w/rest.php/v1/page/${encodeURIComponent(title)}/with_html`,
  { headers: { 'User-Agent': 'Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)' } },
)

if (!response.ok) {
  throw new Error(`Request failed: ${response.status}`)
}

const page = await response.json()
console.log(`${page.title}: ${page.html.length} characters of HTML`)
```
:::

:::code-tab{label="Python"}
```python
from urllib.parse import quote

import requests

title = "Mercury_(planet)"

response = requests.get(
    f"https://en.wikipedia.org/w/rest.php/v1/page/{quote(title, safe='')}/with_html",
    headers={"User-Agent": "Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)"},
)
response.raise_for_status()

page = response.json()
print(f"{page['title']}: {len(page['html'])} characters of HTML")
```
:::

:::code-tab{label="PHP"}
```php
$title = 'Mercury_(planet)';

$ch = curl_init('https://en.wikipedia.org/w/rest.php/v1/page/' . rawurlencode($title) . '/with_html');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FAILONERROR => true,
    CURLOPT_USERAGENT => 'Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)',
]);

$output = curl_exec($ch);

if ($output === false) {
    throw new RuntimeException('Request failed: ' . curl_error($ch));
}

$page = json_decode($output, true, 512, JSON_THROW_ON_ERROR);
echo $page['title'] . ': ' . strlen($page['html']) . ' characters of HTML';
```
:::
::::

## 5. Add attribution

Wikimedia content is free to use in your projects and apps as long as you follow the licensing requirements. To use unmodified text from English Wikipedia, you must credit Wikipedia by including:
- the name of the project
- the name of the article
- a link to the article
- a link to the license

[Learn more about reusing free content.](/apis/licensing)

The Attribution API provides all the information you need to credit Wikipedia through a single endpoint, including visual and sound logos. [Try it out.](/apis/reference/attribution/v0-beta#wikimedia-api-reference/GET/pages/{title}/signals)

::::code-tabs
:::code-tab{label="curl"}
```bash
curl -H 'User-Agent: Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)' 'https://en.wikipedia.org/w/rest.php/attribution/v0-beta/pages/Mercury%20%28planet%29/signals'
```
:::

:::code-tab{label="JavaScript"}
```javascript
const title = 'Mercury_(planet)'

const response = await fetch(
  `https://en.wikipedia.org/w/rest.php/attribution/v0-beta/pages/${encodeURIComponent(title)}/signals`,
  { headers: { 'User-Agent': 'Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)' } },
)

if (!response.ok) {
  throw new Error(`Request failed: ${response.status}`)
}

const { essential } = await response.json()
console.log(essential.source_wiki.site_name)
console.log(essential.title)
console.log(essential.link)
console.log(essential.license.url)
```
:::

:::code-tab{label="Python"}
```python
from urllib.parse import quote

import requests

title = "Mercury_(planet)"

response = requests.get(
    f"https://en.wikipedia.org/w/rest.php/attribution/v0-beta/pages/{quote(title, safe='')}/signals",
    headers={"User-Agent": "Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)"},
)
response.raise_for_status()

essential = response.json()["essential"]
print(essential["source_wiki"]["site_name"])
print(essential["title"])
print(essential["link"])
print(essential["license"]["url"])
```
:::

:::code-tab{label="PHP"}
```php
$title = 'Mercury_(planet)';

$ch = curl_init('https://en.wikipedia.org/w/rest.php/attribution/v0-beta/pages/' . rawurlencode($title) . '/signals');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FAILONERROR => true,
    CURLOPT_USERAGENT => 'Developer Portal sample code (https://www.mediawiki.org/wiki/Talk:Developer_Portal)',
]);

$output = curl_exec($ch);

if ($output === false) {
    throw new RuntimeException('Request failed: ' . curl_error($ch));
}

$essential = json_decode($output, true, 512, JSON_THROW_ON_ERROR)['essential'];
echo $essential['source_wiki']['site_name'] . "\n";
echo $essential['title'] . "\n";
echo $essential['link'] . "\n";
echo $essential['license']['url'] . "\n";
```
:::
::::

:::code-block{label="Response" collapse-after-line="7"}
```json
{
  "essential": {
    "link": "https://en.wikipedia.org/w/index.php?title=Mercury_(planet)&wprov=afsw1",
    "default_brand_marks": [
      {
        "name": "Default logo",
        "url": "https://en.wikipedia.org/static/images/project-logos/enwiki-25.png",
        "type": "logo"
      },
      {
        "name": "Site icon",
        "url": "https://en.wikipedia.org/static/images/icons/enwiki-25.svg",
        "type": "icon"
      },
      {
        "name": "Sound logo",
        "url": "https://upload.wikimedia.org/wikipedia/commons/9/91/Wikimedia_Sonic_Logo_-_4-seconds.wav",
        "type": "audio"
      }
    ],
    "source_wiki": {
      "site_name": "English Wikipedia",
      "project_family": "wikipedia",
      "site_id": "enwiki",
      "site_language": "en",
      "page_language": "en"
    },
    "title": "Mercury (planet)",
    "license": {
      "title": "Creative Commons Attribution-Share Alike 4.0",
      "short": "CC BY-SA 4.0",
      "url": "https://creativecommons.org/licenses/by-sa/4.0/deed.en"
    }
  }
}
```
:::

## Next steps

Now that you can find, fetch, and attribute content from Wikipedia, start building with these next steps.

### [Learn with tutorials](/get-started/tutorials)

Follow step-by-step guides to learn the basics of building with Wikimedia.

### [Explore APIs](/apis/catalog)

Discover APIs by project and topic.

### [Review API policies](/apis/policies)

Wikimedia's content and infrastructure policies are an important part of how free knowledge works. By being aware of the terms and conditions, you help support making Wikimedia APIs free to use.

### [Optimize requests](/apis/requests)

Learn best practices for making requests to Wikimedia APIs.
