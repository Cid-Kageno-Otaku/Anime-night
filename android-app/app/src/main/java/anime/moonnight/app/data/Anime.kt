package anime.moonnight.app.data

data class Anime(
    val id: Int,
    val title: String,
    val subtitle: String,
    val cover: String,
    val score: Int?,
    val episodes: Int?,
    val genres: List<String>
)

object AnimeRepository {
    private const val ENDPOINT = "https://graphql.anilist.co"

    suspend fun trending(): List<Anime> = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
        val query = """
            query {
              Page(page: 1, perPage: 12) {
                media(type: ANIME, sort: TRENDING_DESC) {
                  id
                  title { romaji english }
                  coverImage { extraLarge large }
                  averageScore
                  episodes
                  genres
                }
              }
            }
        """.trimIndent()
        val connection = java.net.URL(ENDPOINT).openConnection() as java.net.HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 12000
            connection.readTimeout = 15000
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.setRequestProperty("Accept", "application/json")
            val payload = org.json.JSONObject().put("query", query).toString()
            connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
            if (connection.responseCode !in 200..299) error("AniList request failed: HTTP ${connection.responseCode}")
            val body = connection.inputStream.bufferedReader().use { it.readText() }
            val media = org.json.JSONObject(body)
                .getJSONObject("data").getJSONObject("Page").getJSONArray("media")
            buildList {
                for (i in 0 until media.length()) {
                    val item = media.getJSONObject(i)
                    val title = item.getJSONObject("title")
                    val cover = item.getJSONObject("coverImage")
                    val genresJson = item.getJSONArray("genres")
                    val genres = buildList {
                        for (j in 0 until genresJson.length()) add(genresJson.getString(j))
                    }
                    add(
                        Anime(
                            id = item.getInt("id"),
                            title = title.optString("english").takeIf { it.isNotBlank() && it != "null" }
                                ?: title.optString("romaji"),
                            subtitle = title.optString("romaji"),
                            cover = cover.optString("extraLarge").ifBlank { cover.optString("large") },
                            score = if (item.isNull("averageScore")) null else item.optInt("averageScore"),
                            episodes = if (item.isNull("episodes")) null else item.optInt("episodes"),
                            genres = genres
                        )
                    )
                }
            }
        } finally {
            connection.disconnect()
        }
    }
}
