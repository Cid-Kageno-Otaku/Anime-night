package anime.moonnight.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import anime.moonnight.app.data.Anime
import anime.moonnight.app.data.AnimeRepository
import anime.moonnight.app.ui.theme.*
import kotlinx.coroutines.launch

private enum class Destination(val label: String) {
    Discover("Discover"), Search("Search"), Library("My list"), Community("Community"), Profile("Profile")
}

@Composable
fun MoonNightApp() {
    var selected by remember { mutableStateOf(Destination.Discover) }
    var anime by remember { mutableStateOf<List<Anime>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            loading = true
            error = null
            try {
                anime = AnimeRepository.trending()
            } catch (e: Exception) {
                error = e.message ?: "Could not load anime right now."
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    Scaffold(
        containerColor = Night,
        bottomBar = {
            NavigationBar(
                containerColor = Color(0xFF10101B),
                contentColor = TextMuted,
                tonalElevation = 0.dp
            ) {
                Destination.entries.forEach { destination ->
                    val icon = when (destination) {
                        Destination.Discover -> Icons.Rounded.Explore
                        Destination.Search -> Icons.Rounded.Search
                        Destination.Library -> Icons.Rounded.BookmarkBorder
                        Destination.Community -> Icons.Rounded.Groups
                        Destination.Profile -> Icons.Rounded.PersonOutline
                    }
                    NavigationBarItem(
                        selected = selected == destination,
                        onClick = { selected = destination },
                        icon = { Icon(icon, contentDescription = destination.label) },
                        label = { Text(destination.label, fontSize = 10.sp, maxLines = 1) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = MoonPurple,
                            selectedTextColor = TextPrimary,
                            indicatorColor = Color(0xFF29213F),
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted
                        )
                    )
                }
            }
        }
    ) { padding ->
        when (selected) {
            Destination.Discover -> DiscoverScreen(
                modifier = Modifier.padding(padding),
                anime = anime,
                loading = loading,
                error = error,
                onRetry = ::load
            )
            Destination.Search -> SimpleScreen("Find your next world", "Search anime, characters and genres.", Icons.Rounded.Search, Modifier.padding(padding))
            Destination.Library -> SimpleScreen("Your moonlit library", "Your watchlist and favourites will live here.", Icons.Rounded.Bookmark, Modifier.padding(padding))
            Destination.Community -> SimpleScreen("The community", "Discussions, groups and anime conversations.", Icons.Rounded.Groups, Modifier.padding(padding))
            Destination.Profile -> SimpleScreen("Your profile", "Your MoonNight identity, activity and settings.", Icons.Rounded.Person, Modifier.padding(padding))
        }
    }
}

@Composable
private fun DiscoverScreen(
    modifier: Modifier,
    anime: List<Anime>,
    loading: Boolean,
    error: String?,
    onRetry: () -> Unit
) {
    Column(
        modifier.fillMaxSize().background(Night).verticalScroll(rememberScrollState())
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 18.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                Modifier.size(42.dp).clip(CircleShape)
                    .background(Brush.linearGradient(listOf(MoonPurple, MoonBlue))),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Rounded.NightlightRound, null, tint = Night, modifier = Modifier.size(25.dp))
            }
            Spacer(Modifier.width(11.dp))
            Column(Modifier.weight(1f)) {
                Text("MOONNIGHT", color = TextPrimary, fontSize = 17.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
                Text("ANIME UNIVERSE", color = TextMuted, fontSize = 9.sp, letterSpacing = 2.2.sp)
            }
            IconButton(onClick = {}) {
                Icon(Icons.Rounded.NotificationsNone, "Notifications", tint = TextPrimary)
            }
            Box(
                Modifier.size(38.dp).clip(CircleShape)
                    .background(SurfaceElevated),
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.PersonOutline, null, tint = MoonBlue) }
        }

        Column(Modifier.padding(horizontal = 20.dp)) {
            Text("YOUR NEXT", color = TextMuted, fontSize = 11.sp, letterSpacing = 3.sp, fontWeight = FontWeight.SemiBold)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("ANIME", color = TextPrimary, fontSize = 31.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
                Spacer(Modifier.width(8.dp))
                Text("UNIVERSE", color = MoonPurple, fontSize = 31.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
            }
            Text("A universe beyond the ordinary.", color = TextMuted, fontSize = 13.sp)
        }

        Spacer(Modifier.height(20.dp))
        HeroCard(anime.firstOrNull())

        Row(
            Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 28.dp, bottom = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text("Trending now", color = TextPrimary, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                Text("Stories lighting up the universe", color = TextMuted, fontSize = 11.sp)
            }
            Text("VIEW ALL  ↗", color = MoonPurple, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
        }

        when {
            loading && anime.isEmpty() -> Box(Modifier.fillMaxWidth().height(190.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = MoonPurple)
            }
            error != null && anime.isEmpty() -> Column(Modifier.padding(22.dp)) {
                Text("The stars are out of reach", color = TextPrimary, fontWeight = FontWeight.Bold)
                Text(error, color = TextMuted, fontSize = 12.sp)
                TextButton(onClick = onRetry) { Text("Try again", color = MoonPurple) }
            }
            else -> LazyRow(
                contentPadding = PaddingValues(horizontal = 20.dp),
                horizontalArrangement = Arrangement.spacedBy(13.dp)
            ) {
                items(anime.drop(1)) { item -> AnimePoster(item) }
            }
        }

        Row(
            Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 30.dp, bottom = 13.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text("Explore by mood", color = TextPrimary, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                Text("Find a story for tonight", color = TextMuted, fontSize = 11.sp)
            }
        }
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 2.dp),
            horizontalArrangement = Arrangement.spacedBy(9.dp)
        ) {
            items(listOf("Fantasy", "Action", "Romance", "Mystery", "Adventure")) { genre ->
                Surface(
                    color = SurfaceElevated,
                    shape = RoundedCornerShape(50),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF302A48))
                ) {
                    Text(genre, color = TextPrimary, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp))
                }
            }
        }
        Spacer(Modifier.height(28.dp))
    }
}

@Composable
private fun HeroCard(featured: Anime?) {
    Box(
        Modifier.fillMaxWidth().padding(horizontal = 18.dp).height(250.dp)
            .clip(RoundedCornerShape(26.dp))
    ) {
        if (featured != null) {
            AsyncImage(
                model = featured.cover,
                contentDescription = featured.title,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop
            )
        }
        Box(
            Modifier.fillMaxSize().background(
                Brush.horizontalGradient(
                    0f to Color(0xF5080811),
                    0.48f to Color(0x99080811),
                    1f to Color(0x22080811)
                )
            )
        )
        Box(
            Modifier.fillMaxSize().background(
                Brush.verticalGradient(listOf(Color.Transparent, Color(0xDD080811)))
            )
        )
        Column(
            Modifier.align(Alignment.BottomStart).padding(20.dp).fillMaxWidth(0.82f)
        ) {
            Surface(color = Color(0xCC9B7BFF), shape = RoundedCornerShape(6.dp)) {
                Text("TONIGHT'S SPOTLIGHT", color = Night, fontSize = 9.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
            }
            Spacer(Modifier.height(10.dp))
            Text(
                featured?.title ?: "Discover your next obsession",
                color = TextPrimary,
                fontSize = 24.sp,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                featured?.genres?.take(3)?.joinToString("  •  ") ?: "Explore stories from every universe",
                color = Color(0xFFD4CDEB),
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Button(
                    onClick = {},
                    colors = ButtonDefaults.buttonColors(containerColor = MoonPurple, contentColor = Night),
                    contentPadding = PaddingValues(horizontal = 17.dp, vertical = 9.dp),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Rounded.Explore, null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Explore", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                }
                if (featured?.score != null) {
                    Spacer(Modifier.width(12.dp))
                    Icon(Icons.Rounded.Star, null, tint = Color(0xFFFFD27A), modifier = Modifier.size(16.dp))
                    Text(" ${featured.score / 10.0}", color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun AnimePoster(anime: Anime) {
    Column(Modifier.width(132.dp)) {
        Box(
            Modifier.fillMaxWidth().height(178.dp).clip(RoundedCornerShape(16.dp))
                .background(SurfaceElevated)
        ) {
            AsyncImage(
                model = anime.cover,
                contentDescription = anime.title,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop
            )
            if (anime.score != null) {
                Surface(
                    modifier = Modifier.align(Alignment.TopEnd).padding(7.dp),
                    color = Color(0xCC11111E),
                    shape = RoundedCornerShape(7.dp)
                ) {
                    Row(Modifier.padding(horizontal = 7.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Star, null, tint = Color(0xFFFFD27A), modifier = Modifier.size(11.dp))
                        Spacer(Modifier.width(3.dp))
                        Text("${anime.score / 10.0}", color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Text(anime.title, color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
        Text(anime.genres.take(2).joinToString(" • "), color = TextMuted, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun SimpleScreen(title: String, description: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier) {
    Column(
        modifier.fillMaxSize().background(Night).padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            Modifier.size(88.dp).clip(RoundedCornerShape(28.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF34245A), Color(0xFF142B4A)))),
            contentAlignment = Alignment.Center
        ) {
            Icon(icon, null, tint = MoonBlue, modifier = Modifier.size(40.dp))
        }
        Spacer(Modifier.height(22.dp))
        Text(title, color = TextPrimary, fontSize = 23.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text(description, color = TextMuted, fontSize = 13.sp)
        Spacer(Modifier.height(20.dp))
        Text("COMING INTO ORBIT", color = MoonPurple, fontSize = 10.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
    }
}
