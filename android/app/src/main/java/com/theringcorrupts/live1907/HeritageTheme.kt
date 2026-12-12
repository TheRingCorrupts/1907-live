package com.theringcorrupts.live1907

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale

// Reference: iOS HeritageDesign.swift, AppFont.swift, MatchdayEdition.swift.
internal object HeritageTokens {
    val ink = Color(0xFF0B2E4B)
    val action = Color(0xFF0068E8)
    val lake = Color(0xFF459BFF)
    val ivory = Color(0xFFF5F5F2)
    val night = Color(0xFF0C0D10)
    val charcoal = Color(0xFF17191E)
    val signature = Color(0xFF0756D9)
    val footer = Color(0xFF0043B6)
    val onBlue = Color(0xFFDBEAFF)
    val inset = 18.dp
    val gap = 8.dp
    val maxWidth = 760.dp
    val hitTarget = 48.dp
    val como = 46.sp
    val opponent = 27.sp
    val score = 36.sp
    val rank = 79.sp
    val metric = 36.sp
    val watermark = 170.sp
    val numberStyle = TextStyle(fontFamily=FontFamily.Default,fontFeatureSettings="tnum")
    fun border(dark:Boolean) = Color(if(dark) 0xFF343438 else 0xFFDDE0E5)
    fun colors(dark:Boolean) = if(dark) darkColorScheme(
        primary=lake, onPrimary=night, background=night, surface=charcoal,
        onBackground=Color(0xFFF2F3F5),onSurface=Color(0xFFF2F3F5),onSurfaceVariant=Color(0xFFA6AFBD),
        surfaceVariant=Color(0xFF262629), secondaryContainer=Color(0xFF19374D),onSecondaryContainer=onBlue,
        outline=border(true),outlineVariant=border(true)
    ) else lightColorScheme(
        primary=action,onPrimary=Color.White,background=ivory,surface=Color.White,
        onBackground=ink,onSurface=ink,onSurfaceVariant=Color(0xFF626D7B),
        surfaceVariant=Color(0xFFE0E3E9),secondaryContainer=Color(0xFFBDD8FF),onSecondaryContainer=ink,
        outline=border(false),outlineVariant=border(false)
    )
    val typography = Typography(
        headlineLarge=TextStyle(fontSize=34.sp,fontWeight=FontWeight.Black,lineHeight=39.sp),
        headlineMedium=TextStyle(fontSize=25.sp,fontWeight=FontWeight.Bold,lineHeight=30.sp),
        titleLarge=TextStyle(fontSize=20.sp,fontWeight=FontWeight.Bold,lineHeight=25.sp),
        titleMedium=TextStyle(fontSize=16.sp,fontWeight=FontWeight.SemiBold,lineHeight=21.sp),
        bodyLarge=TextStyle(fontSize=16.sp,lineHeight=23.sp),
        bodyMedium=TextStyle(fontSize=14.sp,lineHeight=20.sp),
        bodySmall=TextStyle(fontSize=12.sp,lineHeight=17.sp),
        labelLarge=TextStyle(fontSize=14.sp,fontWeight=FontWeight.SemiBold,lineHeight=19.sp),
        labelMedium=TextStyle(fontSize=12.sp,fontWeight=FontWeight.Medium,lineHeight=16.sp),
        labelSmall=TextStyle(fontSize=11.sp,fontWeight=FontWeight.Bold,lineHeight=15.sp)
    )
}

@Composable
internal fun HeritageSegment(label:String,selected:Boolean,onClick:()->Unit,modifier:Modifier=Modifier,uppercase:Boolean=false) {
    val scheme=MaterialTheme.colorScheme
    val haptic=LocalHapticFeedback.current
    Box(modifier.heightIn(min=HeritageTokens.hitTarget).drawBehind {
        if(selected) { val thickness=3.dp.toPx(); drawRect(scheme.primary,topLeft=Offset(0f,size.height-thickness),size=androidx.compose.ui.geometry.Size(size.width,thickness)) }
    }.selectable(selected=selected,role=Role.Tab,onClick={
        if(!selected) {haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove);onClick()}
    })) {
        Box(Modifier.align(Alignment.Center).padding(horizontal=8.dp,vertical=8.dp)) {
            Text(if(uppercase) tr(label).uppercase(Locale.ROOT) else tr(label),style=MaterialTheme.typography.labelLarge,
                color=if(selected) scheme.primary else scheme.onSurfaceVariant,
                fontWeight=if(selected) FontWeight.Bold else FontWeight.Medium,textAlign=TextAlign.Center,maxLines=2)
        }
    }
}
@Composable
internal fun HeritageSegments(options:List<String>,selected:String,onSelect:(String)->Unit) {
    Column(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().selectableGroup()) {
            options.forEach { option -> HeritageSegment(option,option==selected,{onSelect(option)},Modifier.weight(1f)) }
        }
        HorizontalDivider(thickness=1.dp,color=MaterialTheme.colorScheme.outlineVariant)
    }
}
@Composable
internal fun HeritageMasthead(dark:Boolean,showTeams:Boolean,women:Boolean,onTeam:(Boolean)->Unit,onBack:(()->Unit)?) {
    Surface(color=MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxWidth().statusBarsPadding()) {
            Box(Modifier.fillMaxWidth(),contentAlignment=Alignment.Center) {
                Row(Modifier.widthIn(max=HeritageTokens.maxWidth).fillMaxWidth().padding(horizontal=HeritageTokens.inset,vertical=3.dp),
                    verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(4.dp)) {
                    if(onBack!=null) IconButton(onClick=onBack) {Icon(Icons.AutoMirrored.Filled.ArrowBack,"Back")}
                    Row(Modifier.weight(1f).semantics {contentDescription="1907 Plus"},verticalAlignment=Alignment.CenterVertically) {
                        Text("1907",style=MaterialTheme.typography.headlineLarge,color=if(dark) Color.White else HeritageTokens.ink,maxLines=1)
                        Text("+",style=MaterialTheme.typography.headlineLarge,color=MaterialTheme.colorScheme.primary,maxLines=1)
                    }
                    if(showTeams) Row(Modifier.selectableGroup()) {
                        HeritageSegment("Men",!women,{onTeam(false)},uppercase=true)
                        HeritageSegment("Women",women,{onTeam(true)},uppercase=true)
                    }
                }
            }
            HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
        }
    }
}
@Composable
internal fun HeritageBanner(title:String,watermark:String="07") {
    Box(Modifier.fillMaxWidth().background(HeritageTokens.signature)) {
        Canvas(Modifier.matchParentSize()) {
            for(i in -16..70) {
                val x=i*14.dp.toPx()
                drawLine(Color.White.copy(alpha=.055f),Offset(x,0f),Offset(x-size.height,size.height),strokeWidth=1.dp.toPx())
            }
            val wedge=Path().apply {moveTo(size.width*.76f,0f);lineTo(size.width,0f);lineTo(size.width,size.height);lineTo(size.width*.47f,size.height);close()}
            drawPath(wedge,Color.White.copy(alpha=.065f))
        }
        Text(watermark,Modifier.align(Alignment.CenterEnd).padding(end=12.dp),fontSize=70.sp,fontWeight=FontWeight.Black,color=Color.White.copy(alpha=.12f),lineHeight=70.sp)
        Text(tr(title),Modifier.padding(horizontal=HeritageTokens.inset,vertical=18.dp).semantics {heading()},style=MaterialTheme.typography.headlineLarge,color=Color.White)
    }
}
@Composable
internal fun HeritageSection(title:String,action:String?=null,onAction:(()->Unit)?=null) {
    Column(Modifier.fillMaxWidth().padding(top=6.dp)) {
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            Text(tr(title).uppercase(Locale.ROOT),Modifier.weight(1f).semantics {heading()},style=MaterialTheme.typography.labelSmall,
                color=MaterialTheme.colorScheme.onSurfaceVariant,letterSpacing=1.sp)
            if(action!=null && onAction!=null) TextButton(onClick=onAction) {Text(tr(action),style=MaterialTheme.typography.labelMedium)}
        }
        Spacer(Modifier.height(6.dp))
        HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
    }
}
